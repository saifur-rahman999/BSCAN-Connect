import { describe, it, expect, beforeEach, beforeAll, afterAll, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { setupIsolatedDatabase, teardownIsolatedDatabase } from "@/test/isolated-db";

let prisma: PrismaClient;
vi.mock("@/lib/db", () => ({
  get db() {
    return prisma;
  }
}));

import * as authorization from "@/lib/auth/authorization";

vi.mock("@/lib/auth/authorization", () => ({
  requireRole: vi.fn(),
}));

import {
  addOrganizationSource,
  addOrganizationVerification,
  changeOrganizationStatus,
  createOrganization,
  getOrganizationDetail,
  removeOrganizationSource,
  updateOrganization,
} from "@/lib/admin/organization-service";
import {
  addServiceSource,
  addServiceVerification,
  changeServiceStatus,
  createService,
  getServiceDetail,
} from "@/lib/admin/service-service";
import {
  addOpportunitySource,
  addOpportunityVerification,
  changeOpportunityStatus,
  createOpportunity,
  getOpportunityDetail,
  updateOpportunity,
} from "@/lib/admin/opportunity-service";
import { ConcurrencyError } from "@/lib/admin/concurrency";
import { PublicationBlockedError } from "@/lib/admin/publication-guard";

const adminUser = {
  id: "admin-user-1",
  email: "admin@bscan.test",
  displayName: "Fictional Admin",
  role: "BSCAN_ADMIN" as const,
  status: "ACTIVE" as const,
};

const INTERNAL_NOTE = "CONFIDENTIAL-TEST-NOTE must never leak into public projections or audit metadata.";

function validOrganizationInput(overrides: Record<string, unknown> = {}) {
  return {
    name: "Fictional Demonstration Organization",
    description: "A clearly fictional organization used only for automated testing.",
    websiteUrl: null,
    organizationType: "NGO",
    serviceAreaSummary: null,
    accessibilitySummary: "Ramp access confirmed by the fictional source.",
    division: "Dhaka",
    district: "Dhaka",
    upazila: null,
    contacts: [
      { name: "Fictional Contact", roleTitle: null, email: "contact@example.invalid", phone: null, isPublic: true },
    ],
    ...overrides,
  };
}

function validSourceInput(overrides: Record<string, unknown> = {}) {
  return {
    url: "https://example.invalid/fictional-source",
    title: "Fictional source page",
    accessedAt: "2026-08-01",
    sourceDate: "",
    ...overrides,
  };
}

function validVerificationInput(overrides: Record<string, unknown> = {}) {
  return {
    status: "VERIFIED",
    verifiedAt: "2026-08-02",
    nextReviewAt: "2027-08-02",
    internalNotes: INTERNAL_NOTE,
    ...overrides,
  };
}

async function publishableOrganizationId() {
  const created = await createOrganization(validOrganizationInput());
  await addOrganizationSource(created.id, validSourceInput());
  await addOrganizationVerification(created.id, validVerificationInput());
  return created.id;
}

beforeAll(async () => {
  const setup = await setupIsolatedDatabase();
  prisma = setup.prisma;
  await prisma.user.upsert({
    where: { id: adminUser.id },
    update: {},
    create: {
      id: adminUser.id,
      email: adminUser.email,
      displayName: adminUser.displayName,
      role: adminUser.role,
    },
  });
});

afterAll(async () => {
  await teardownIsolatedDatabase(prisma);
});

beforeEach(async () => {
  vi.mocked(authorization.requireRole).mockReset();
  vi.mocked(authorization.requireRole).mockResolvedValue(adminUser);
});

describe("organization persistence", () => {
  let orgId: string;

  beforeEach(async () => {
    const created = await createOrganization(validOrganizationInput());
    orgId = created.id;
  });

  it("creates a draft with a unique slug and an audit entry", async () => {
    const detail = await getOrganizationDetail(orgId);
    expect(detail.status).toBe("DRAFT");
    expect(detail.slug).toMatch(/^fictional-demonstration-organization/);
    expect(detail.auditEntries).toHaveLength(1);
    expect(detail.auditEntries[0].action).toBe("CREATE");
  });

  it("generates collision-safe slugs with suffixes", async () => {
    const second = await createOrganization(validOrganizationInput());

    const slugs = (await prisma.organization.findMany({ select: { slug: true } })).map((row) => row.slug);
    const uniqueSlugs = new Set(slugs);
    expect(uniqueSlugs.size).toBe(slugs.length);
    expect(slugs.filter((slug) => slug.startsWith("fictional-demonstration-organization")).length).toBeGreaterThanOrEqual(2);
    expect(uniqueSlugs).toContain(second.slug);
  });

  it("keeps the slug stable when the name is edited", async () => {
    const before = await prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
    const detail = await getOrganizationDetail(orgId);

    await updateOrganization(orgId, validOrganizationInput({
      name: "Renamed Fictional Organization",
      updatedAt: detail.updatedAt,
    }));

    const after = await prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
    expect(after.slug).toBe(before.slug);
    expect(after.name).toBe("Renamed Fictional Organization");
  });

  it("rejects stale updates through atomic optimistic concurrency", async () => {
    const detail = await getOrganizationDetail(orgId);

    await updateOrganization(orgId, validOrganizationInput({
      description: "First fictional edit wins.",
      updatedAt: detail.updatedAt,
    }));

    await expect(
      updateOrganization(orgId, validOrganizationInput({
        description: "Stale fictional edit must be rejected.",
        updatedAt: detail.updatedAt,
      })),
    ).rejects.toBeInstanceOf(ConcurrencyError);

    const record = await prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
    expect(record.description).toBe("First fictional edit wins.");
  });

  it("rolls back the whole transaction when an update fails mid-flight", async () => {
    const detail = await getOrganizationDetail(orgId);
    const contactsBefore = await prisma.organizationContact.findMany({ where: { organizationId: orgId } });
    const auditsBefore = await prisma.auditLog.count({
      where: { entityType: "ORGANIZATION", entityId: orgId },
    });

    // Duplicate contact entries fail validation inside the same submission.
    await expect(
      updateOrganization(orgId, validOrganizationInput({
        updatedAt: detail.updatedAt,
        contacts: [
          { name: "Duplicate Contact", roleTitle: null, email: null, phone: null, isPublic: false },
          { name: "Duplicate Contact", roleTitle: null, email: null, phone: null, isPublic: false },
        ],
      })),
    ).rejects.toThrow();

    const record = await prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
    const contactsAfter = await prisma.organizationContact.findMany({ where: { organizationId: orgId } });
    const auditsAfter = await prisma.auditLog.count({
      where: { entityType: "ORGANIZATION", entityId: orgId },
    });

    expect(record.description).not.toContain("Duplicate");
    expect(contactsAfter.map((contact) => contact.name).sort()).toEqual(
      contactsBefore.map((contact) => contact.name).sort(),
    );
    expect(auditsAfter).toBe(auditsBefore);
  });
});

describe("service and opportunity relationships", () => {
  let orgId: string;

  beforeAll(async () => {
    orgId = (await createOrganization(validOrganizationInput())).id;
  });

  it("creates services only under existing organizations", async () => {
    const service = await createService({
      organizationId: orgId,
      title: "Fictional Skill Training",
      summary: "A fictional training summary for tests.",
      description: "A fictional training description for automated tests.",
      category: "SKILLS_TRAINING",
      deliveryMode: "IN_PERSON",
      accessibilitySummary: null,
      eligibilitySummary: null,
      contactInstructions: null,
      division: null,
      district: "Dhaka",
      upazila: null,
    });
    const detail = await getServiceDetail(service.id);
    expect(detail.organizationName).toContain("Fictional Demonstration");

    await expect(
      createService({
        organizationId: "missing-org-id",
        title: "Fictional Orphan Service",
        summary: "A fictional summary long enough.",
        description: "A fictional description long enough.",
        category: "OTHER",
        deliveryMode: "REMOTE",
        accessibilitySummary: null,
        eligibilitySummary: null,
        contactInstructions: null,
        division: null,
        district: null,
        upazila: null,
      }),
    ).rejects.toThrow(/does not exist/);
  });

  it("creates opportunities only under existing organizations", async () => {
    const opportunity = await createOpportunity({
      organizationId: orgId,
      type: "TRAINING",
      title: "Fictional Inclusive Training",
      summary: "A fictional opportunity summary for tests.",
      description: "A fictional opportunity description for automated tests.",
      applicationUrl: null,
      activeFrom: "",
      deadline: "2099-09-01",
      deliveryMode: "HYBRID",
      inclusionClassification: "PWD_RESERVED",
      disabilityEligibilitySummary: "The fictional source confirms seats reserved for persons with disabilities.",
      eligibilitySummary: null,
      educationRequirement: null,
      minimumAge: 18,
      maximumAge: 35,
      employmentType: null,
      compensationSummary: null,
      division: null,
      district: null,
      upazila: null,
    });

    const stored = await prisma.opportunity.findUniqueOrThrow({ where: { id: opportunity.id } });
    // Deadline interpreted as the last moment of that Bangladesh day.
    expect(stored.deadline!.toISOString()).toBe("2099-09-01T17:59:59.999Z");

    await expect(
      createOpportunity({
        organizationId: "missing-org-id",
        type: "EDUCATION",
        title: "Fictional Orphan Opportunity",
        summary: "A fictional summary long enough.",
        description: "A fictional description long enough.",
        applicationUrl: null,
        activeFrom: "",
        deadline: "",
        deliveryMode: "REMOTE",
        inclusionClassification: "GENERAL_UNVERIFIED",
        disabilityEligibilitySummary: null,
        eligibilitySummary: null,
        educationRequirement: null,
        minimumAge: null,
        maximumAge: null,
        employmentType: null,
        compensationSummary: null,
        division: null,
        district: null,
        upazila: null,
      }),
    ).rejects.toThrow(/does not exist/);
  });
});

describe("publication workflow and evidence policy", () => {
  it("blocks publication without evidence, then publishes once evidence exists", async () => {
    const orgId = await publishableOrganizationId();

    // Start as draft; publishing directly from DRAFT is forbidden by transitions.
    await changeOrganizationStatus(orgId, "UNDER_REVIEW", { updatedAt: (await getOrganizationDetail(orgId)).updatedAt });

    // Remove the source on the never-published record to simulate missing evidence.
    const detail = await getOrganizationDetail(orgId);
    await removeOrganizationSource(orgId, detail.sources[0].id);

    await expect(
      changeOrganizationStatus(orgId, "PUBLISHED", { updatedAt: (await getOrganizationDetail(orgId)).updatedAt }),
    ).rejects.toBeInstanceOf(PublicationBlockedError);

    const blocked = await getOrganizationDetail(orgId);
    expect(blocked.status).toBe("UNDER_REVIEW");

    // Restore evidence and verify; then publication succeeds.
    await addOrganizationSource(orgId, validSourceInput());
    await addOrganizationVerification(orgId, validVerificationInput());
    await changeOrganizationStatus(orgId, "PUBLISHED", { updatedAt: (await getOrganizationDetail(orgId)).updatedAt });

    const published = await getOrganizationDetail(orgId);
    expect(published.status).toBe("PUBLISHED");
    expect(published.publishedAt).not.toBeNull();
  });

  it("forbids invalid transitions without mutating the database", async () => {
    const orgId = await publishableOrganizationId();
    const before = await prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
    const auditsBefore = await prisma.auditLog.count({ where: { entityType: "ORGANIZATION", entityId: orgId } });

    // DRAFT -> PUBLISHED is not permitted even though evidence exists.
    await expect(
      changeOrganizationStatus(orgId, "PUBLISHED", { updatedAt: before.updatedAt.toISOString() }),
    ).rejects.toThrow();

    const after = await prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
    expect(after.status).toBe(before.status);
    expect(after.updatedAt.getTime()).toBe(before.updatedAt.getTime());
    expect(await prisma.auditLog.count({ where: { entityType: "ORGANIZATION", entityId: orgId } })).toBe(auditsBefore);
  });

  it("moves published records to NEEDS_REVIEW after a material edit, in one transaction", async () => {
    const orgId = await publishableOrganizationId();
    await changeOrganizationStatus(orgId, "UNDER_REVIEW", { updatedAt: (await getOrganizationDetail(orgId)).updatedAt });
    await changeOrganizationStatus(orgId, "PUBLISHED", { updatedAt: (await getOrganizationDetail(orgId)).updatedAt });

    const auditsBefore = await prisma.auditLog.count({ where: { entityType: "ORGANIZATION", entityId: orgId } });
    const result = await updateOrganization(orgId, validOrganizationInput({
      description: "Materially changed fictional description.",
      updatedAt: (await getOrganizationDetail(orgId)).updatedAt,
    }));

    expect(result.materialChanges).toContain("description");
    const after = await prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
    expect(after.status).toBe("NEEDS_REVIEW");
    expect(after.publishedAt).not.toBeNull();
    expect(await prisma.auditLog.count({ where: { entityType: "ORGANIZATION", entityId: orgId } })).toBe(auditsBefore + 2);

    // A new verification is required before republishing.
    await changeOrganizationStatus(orgId, "UNDER_REVIEW", { updatedAt: (await getOrganizationDetail(orgId)).updatedAt });
    await expect(
      changeOrganizationStatus(orgId, "PUBLISHED", { updatedAt: (await getOrganizationDetail(orgId)).updatedAt }),
    ).rejects.toBeInstanceOf(PublicationBlockedError);

    await addOrganizationVerification(orgId, validVerificationInput({ verifiedAt: "2026-08-05", nextReviewAt: "2027-08-06" }));
    await changeOrganizationStatus(orgId, "PUBLISHED", { updatedAt: (await getOrganizationDetail(orgId)).updatedAt });
    const republished = await prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
    expect(republished.status).toBe("PUBLISHED");
  });

  it("keeps non-material administrative edits published", async () => {
    const orgId = await publishableOrganizationId();
    await changeOrganizationStatus(orgId, "UNDER_REVIEW", { updatedAt: (await getOrganizationDetail(orgId)).updatedAt });
    await changeOrganizationStatus(orgId, "PUBLISHED", { updatedAt: (await getOrganizationDetail(orgId)).updatedAt });

    const result = await updateOrganization(orgId, validOrganizationInput({
      updatedAt: (await getOrganizationDetail(orgId)).updatedAt,
    }));

    expect(result.materialChanges).toEqual([]);
    expect(result.status).toBe("PUBLISHED");
  });

  it("preserves sources of published records while appending remains allowed", async () => {
    const orgId = await publishableOrganizationId();
    const detail = await getOrganizationDetail(orgId);
    await changeOrganizationStatus(orgId, "UNDER_REVIEW", { updatedAt: detail.updatedAt });
    await changeOrganizationStatus(orgId, "PUBLISHED", { updatedAt: (await getOrganizationDetail(orgId)).updatedAt });

    const sourceId = (await getOrganizationDetail(orgId)).sources[0].id;
    await expect(removeOrganizationSource(orgId, sourceId)).rejects.toThrow(/must be preserved/i);

    const countBefore = (await getOrganizationDetail(orgId)).sources.length;
    await addOrganizationSource(orgId, validSourceInput({ url: "https://example.invalid/appended-source" }));
    expect((await getOrganizationDetail(orgId)).sources.length).toBe(countBefore + 1);
  });

  it("allows removing draft sources of never-published records", async () => {
    const orgId = await publishableOrganizationId();
    const detail = await getOrganizationDetail(orgId);
    const removed = await removeOrganizationSource(orgId, detail.sources[0].id);
    expect(removed.removed).toBe(true);
    expect((await getOrganizationDetail(orgId)).sources).toHaveLength(0);
  });

  it("appends verification records without editing previous ones", async () => {
    const orgId = await publishableOrganizationId();
    const first = (await getOrganizationDetail(orgId)).verificationRecords[0];

    await addOrganizationVerification(orgId, validVerificationInput({
      status: "REJECTED",
      verifiedAt: "2026-08-03",
      nextReviewAt: "",
      internalNotes: null,
    }));

    const records = (await getOrganizationDetail(orgId)).verificationRecords;
    expect(records).toHaveLength(2);
    expect(records.map((record) => record.id)).toContain(first.id);
    expect(records.filter((record) => record.internalNotes === INTERNAL_NOTE)).toHaveLength(1);
  });

  it("archives without deleting anything and allows privileged restore to draft", async () => {
    const orgId = await publishableOrganizationId();
    const sourcesBefore = (await getOrganizationDetail(orgId)).sources.length;
    const verificationsBefore = (await getOrganizationDetail(orgId)).verificationRecords.length;

    await changeOrganizationStatus(orgId, "ARCHIVED", { updatedAt: (await getOrganizationDetail(orgId)).updatedAt });
    const archived = await getOrganizationDetail(orgId);
    expect(archived.status).toBe("ARCHIVED");
    expect(archived.sources).toHaveLength(sourcesBefore);
    expect(archived.verificationRecords).toHaveLength(verificationsBefore);

    // Archived records are frozen for evidence changes but remain readable.
    await expect(addOrganizationSource(orgId, validSourceInput())).rejects.toThrow(/archived/i);

    // Invalid transition ARCHIVED -> PUBLISHED is rejected server-side.
    await expect(
      changeOrganizationStatus(orgId, "PUBLISHED", { updatedAt: (await getOrganizationDetail(orgId)).updatedAt }),
    ).rejects.toThrow();

    await changeOrganizationStatus(orgId, "DRAFT", { updatedAt: (await getOrganizationDetail(orgId)).updatedAt });
    expect((await getOrganizationDetail(orgId)).status).toBe("DRAFT");
  });

  it("runs services and opportunities through the same guarded lifecycle", async () => {
    const orgId = await publishableOrganizationId();

    const service = await createService({
      organizationId: orgId,
      title: "Fictional Lifecycle Service",
      summary: "A fictional lifecycle summary for tests.",
      description: "A fictional lifecycle description for automated tests.",
      category: "EDUCATION_SUPPORT",
      deliveryMode: "REMOTE",
      accessibilitySummary: null,
      eligibilitySummary: null,
      contactInstructions: null,
      division: null,
      district: null,
      upazila: null,
    });
    await addServiceSource(service.id, validSourceInput());
    await addServiceVerification(service.id, validVerificationInput());
    await changeServiceStatus(service.id, "UNDER_REVIEW", { updatedAt: (await getServiceDetail(service.id)).updatedAt });
    await changeServiceStatus(service.id, "PUBLISHED", { updatedAt: (await getServiceDetail(service.id)).updatedAt });
    expect((await getServiceDetail(service.id)).status).toBe("PUBLISHED");

    // Opportunity material edit + stale-token rejection.
    const opportunity = await createOpportunity({
      organizationId: orgId,
      type: "SCHOLARSHIP",
      title: "Fictional Lifecycle Scholarship",
      summary: "A fictional scholarship summary for tests.",
      description: "A fictional scholarship description for automated tests.",
      applicationUrl: null,
      activeFrom: "",
      deadline: "2099-01-31",
      deliveryMode: "NOT_SPECIFIED",
      inclusionClassification: "GENERAL_UNVERIFIED",
      disabilityEligibilitySummary: null,
      eligibilitySummary: null,
      educationRequirement: null,
      minimumAge: null,
      maximumAge: null,
      employmentType: null,
      compensationSummary: null,
      division: null,
      district: null,
      upazila: null,
    });

    const detail = await getOpportunityDetail(opportunity.id);
    await updateOpportunity(opportunity.id, {
      organizationId: orgId,
      type: "SCHOLARSHIP",
      title: detail.title,
      summary: detail.summary,
      description: detail.description,
      applicationUrl: "",
      activeFrom: "",
      deadline: "2099-02-28",
      deliveryMode: "NOT_SPECIFIED",
      inclusionClassification: "GENERAL_UNVERIFIED",
      disabilityEligibilitySummary: "",
      eligibilitySummary: "Updated fictional eligibility note.",
      educationRequirement: "",
      minimumAge: "",
      maximumAge: "",
      employmentType: "",
      compensationSummary: "",
      division: "",
      district: "",
      upazila: "",
      updatedAt: detail.updatedAt,
    });

    await expect(
      updateOpportunity(opportunity.id, {
        organizationId: orgId,
        type: "SCHOLARSHIP",
        title: detail.title,
        summary: detail.summary,
        description: detail.description,
        applicationUrl: "",
        activeFrom: "",
        deadline: "2099-03-31",
        deliveryMode: "NOT_SPECIFIED",
        inclusionClassification: "GENERAL_UNVERIFIED",
        disabilityEligibilitySummary: "",
        eligibilitySummary: "Stale fictional edit.",
        educationRequirement: "",
        minimumAge: "",
        maximumAge: "",
        employmentType: "",
        compensationSummary: "",
        division: "",
        district: "",
        upazila: "",
        updatedAt: detail.updatedAt,
      }),
    ).rejects.toBeInstanceOf(ConcurrencyError);

    const afterEdit = await prisma.opportunity.findUniqueOrThrow({ where: { id: opportunity.id } });
    expect(afterEdit.deadline!.toISOString()).toBe("2099-02-28T17:59:59.999Z");
  });

  it("blocks publishing expired opportunities regardless of other evidence", async () => {
    const orgId = await publishableOrganizationId();
    const opportunity = await createOpportunity({
      organizationId: orgId,
      type: "EMPLOYMENT",
      title: "Fictional Expired Opportunity",
      summary: "A fictional expired opportunity summary.",
      description: "A fictional expired opportunity description.",
      applicationUrl: null,
      activeFrom: "",
      deadline: "2026-07-31",
      deliveryMode: "NOT_SPECIFIED",
      inclusionClassification: "GENERAL_UNVERIFIED",
      disabilityEligibilitySummary: null,
      eligibilitySummary: null,
      educationRequirement: null,
      minimumAge: null,
      maximumAge: null,
      employmentType: null,
      compensationSummary: null,
      division: null,
      district: null,
      upazila: null,
    });

    await addOpportunitySource(opportunity.id, validSourceInput());
    await addOpportunityVerification(opportunity.id, validVerificationInput());
    await changeOpportunityStatus(opportunity.id, "UNDER_REVIEW", { updatedAt: (await getOpportunityDetail(opportunity.id)).updatedAt });

    await expect(
      changeOpportunityStatus(opportunity.id, "PUBLISHED", { updatedAt: (await getOpportunityDetail(opportunity.id)).updatedAt }),
    ).rejects.toBeInstanceOf(PublicationBlockedError);
    expect((await getOpportunityDetail(opportunity.id)).status).toBe("UNDER_REVIEW");
  });
});

describe("audit hygiene", () => {
  it("records sanitized summaries and never stores internal notes or contact payloads", async () => {
    const orgId = await publishableOrganizationId();
    await changeOrganizationStatus(orgId, "UNDER_REVIEW", { updatedAt: (await getOrganizationDetail(orgId)).updatedAt });
    await changeOrganizationStatus(orgId, "PUBLISHED", { updatedAt: (await getOrganizationDetail(orgId)).updatedAt });
    await updateOrganization(orgId, validOrganizationInput({
      description: "Another material fictional change.",
      updatedAt: (await getOrganizationDetail(orgId)).updatedAt,
    }));
    await addOrganizationVerification(orgId, validVerificationInput());

    const logs = await prisma.auditLog.findMany({ where: { entityType: "ORGANIZATION", entityId: orgId } });
    expect(logs.length).toBeGreaterThanOrEqual(5);
    for (const log of logs) {
      expect(log.summary).not.toContain(INTERNAL_NOTE);
      expect(log.summary).not.toContain("contact@example.invalid");
      expect(JSON.stringify(log)).not.toContain(INTERNAL_NOTE);
      expect(Object.keys(log)).not.toContain("metadata");
    }

    const statuses = logs.filter((log) => log.action === "STATUS_CHANGE").map((log) => log.summary);
    expect(statuses.some((summary) => summary.includes("NEEDS_REVIEW"))).toBe(true);
  });

  it("never exposes internal notes through the shared public verification mapper", async () => {
    const orgId = await publishableOrganizationId();
    await addOrganizationVerification(orgId, validVerificationInput());

    const detail = await getOrganizationDetail(orgId);
    // The admin DTO may show internal notes to authorized staff...
    expect(detail.verificationRecords.some((record) => record.internalNotes === INTERNAL_NOTE)).toBe(true);

    // ...but the public projection path strips them.
    const { toPublicSourceSummary } = await import("@/lib/admin/admin-projections");
    const sources = await prisma.sourceReference.findMany({ where: { organizationId: orgId } });
    const publicSources = toPublicSourceSummary(sources);
    for (const source of publicSources) {
      expect(Object.keys(source)).toEqual(["url", "title", "accessedAt"]);
    }

    const { toPublicVerificationSummary } = await import("@/lib/validation/publication");
    const verification = await prisma.verificationRecord.findFirstOrThrow({
      where: { organizationId: orgId, status: "VERIFIED" },
    });
    const publicSummary = toPublicVerificationSummary({
      sources: sources.map((source) => ({ url: source.url, title: source.title, accessedAt: source.accessedAt })),
      verification: {
        status: verification.status,
        verifiedById: adminUser.id,
        verifiedAt: verification.verifiedAt,
        nextReviewAt: verification.nextReviewAt,
        internalNotes: INTERNAL_NOTE,
      },
    }, () => new Date(Date.parse("2026-08-04T00:00:00.000Z")));
    expect(JSON.stringify(publicSummary)).not.toContain(INTERNAL_NOTE);
  });

  it("does not write audit entries when a mutation fails", async () => {
    const orgId = await publishableOrganizationId();
    const before = await prisma.auditLog.count({ where: { entityType: "ORGANIZATION", entityId: orgId } });

    await expect(
      changeOrganizationStatus(orgId, "PUBLISHED", { updatedAt: "not-a-timestamp" }),
    ).rejects.toThrow(ConcurrencyError);

    await expect(addOrganizationVerification(orgId, validVerificationInput({ nextReviewAt: "" }))).rejects.toThrow();

    expect(await prisma.auditLog.count({ where: { entityType: "ORGANIZATION", entityId: orgId } })).toBe(before);
  });
});
