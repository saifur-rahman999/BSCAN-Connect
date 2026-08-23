import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { ContentStatus, PrismaClient } from "@/generated/prisma/client";
import { setupIsolatedDatabase, teardownIsolatedDatabase } from "@/test/isolated-db";

let prisma: PrismaClient;
vi.mock("@/lib/db", () => ({
  get db() {
    return prisma;
  },
}));

import {
  getPublicOpportunityBySlug,
  getPublicOrganizationBySlug,
  getPublicServiceBySlug,
  listPublicDistricts,
  listPublicOpportunities,
  listPublicOrganizations,
  listPublicServiceCategories,
  listPublicServices,
} from "./public-repository";

const FAR_FUTURE = new Date("2099-01-01T00:00:00.000Z");
const LONG_PAST = new Date("2020-01-01T00:00:00.000Z");
const VERIFIED_AT = new Date("2026-08-01T00:00:00.000Z");

let counter = 0;

async function seedOrganization(
  options: {
    slug?: string;
    name?: string;
    status?: ContentStatus;
    district?: string | null;
    nextReviewAt?: Date;
    description?: string;
  } = {},
) {
  counter += 1;
  const organization = await prisma.organization.create({
    data: {
      id: `org-${counter}`,
      name: options.name ?? `Demo Organization ${counter}`,
      slug: options.slug ?? `demo-org-${counter}`,
      description:
        options.description ?? `A fictional demonstration organization number ${counter}.`,
      status: options.status ?? "PUBLISHED",
      district: options.district === undefined ? "Dhaka" : options.district,
    },
  });
  await prisma.verificationRecord.create({
    data: {
      id: `v-org-${counter}`,
      organizationId: organization.id,
      status: "VERIFIED",
      verifiedAt: VERIFIED_AT,
      nextReviewAt: options.nextReviewAt ?? FAR_FUTURE,
    },
  });
  return organization;
}

async function seedService(
  organizationId: string,
  options: {
    slug?: string;
    title?: string;
    status?: ContentStatus;
    category?: string;
    deliveryMode?: "IN_PERSON" | "REMOTE" | "HYBRID" | "NOT_SPECIFIED";
    district?: string | null;
    summary?: string;
    nextReviewAt?: Date;
  } = {},
) {
  counter += 1;
  const service = await prisma.service.create({
    data: {
      id: `svc-${counter}`,
      organizationId,
      title: options.title ?? `Demo Service ${counter}`,
      slug: options.slug ?? `demo-service-${counter}`,
      summary: options.summary ?? `A fictional demonstration service ${counter}.`,
      description: "A fictional demonstration service description.",
      category: options.category ?? "SKILLS_TRAINING",
      deliveryMode: options.deliveryMode ?? "IN_PERSON",
      status: options.status ?? "PUBLISHED",
      district: options.district === undefined ? "Dhaka" : options.district,
    },
  });
  await prisma.verificationRecord.create({
    data: {
      id: `v-svc-${counter}`,
      serviceId: service.id,
      status: "VERIFIED",
      verifiedAt: VERIFIED_AT,
      nextReviewAt: options.nextReviewAt ?? FAR_FUTURE,
    },
  });
  return service;
}

async function seedOpportunity(
  organizationId: string,
  options: {
    slug?: string;
    title?: string;
    status?: ContentStatus;
    type?: "EMPLOYMENT" | "EDUCATION" | "TRAINING" | "SCHOLARSHIP";
    classification?: "PWD_RESERVED" | "EXPLICITLY_INCLUSIVE" | "GENERAL_UNVERIFIED";
    district?: string | null;
    deadline?: Date | null;
    nextReviewAt?: Date;
    summary?: string;
  } = {},
) {
  counter += 1;
  const opportunity = await prisma.opportunity.create({
    data: {
      id: `opp-${counter}`,
      organizationId,
      title: options.title ?? `Demo Opportunity ${counter}`,
      slug: options.slug ?? `demo-opportunity-${counter}`,
      summary: options.summary ?? `A fictional demonstration opportunity ${counter}.`,
      description: "A fictional demonstration opportunity description.",
      type: options.type ?? "EMPLOYMENT",
      inclusionClassification: options.classification ?? "GENERAL_UNVERIFIED",
      status: options.status ?? "PUBLISHED",
      deadline: options.deadline === undefined ? FAR_FUTURE : options.deadline,
      district: options.district === undefined ? "Dhaka" : options.district,
    },
  });
  await prisma.verificationRecord.create({
    data: {
      id: `v-opp-${counter}`,
      opportunityId: opportunity.id,
      status: "VERIFIED",
      verifiedAt: VERIFIED_AT,
      nextReviewAt: options.nextReviewAt ?? FAR_FUTURE,
    },
  });
  return opportunity;
}

describe("public repository visibility and discovery", () => {
  beforeAll(async () => {
    const setup = await setupIsolatedDatabase();
    prisma = setup.prisma;
  });

  afterAll(async () => {
    await teardownIsolatedDatabase(prisma);
  });

  beforeEach(async () => {
    await prisma.verificationRecord.deleteMany({});
    await prisma.service.deleteMany({});
    await prisma.opportunity.deleteMany({});
    await prisma.organization.deleteMany({});
    counter = 0;
  });

  it("lists organizations that satisfy the full visibility policy", async () => {
    const visible = await seedOrganization({ name: "Visible Demo Org", slug: "visible-org" });
    await seedOrganization({ name: "Draft Org", slug: "draft-org", status: "DRAFT" });
    await seedOrganization({
      name: "Stale Verification Org",
      slug: "stale-org",
      nextReviewAt: LONG_PAST,
    });

    const results = await listPublicOrganizations({ q: "", district: "" });
    expect(results.map((organization) => organization.slug)).toEqual(["visible-org"]);
    expect(results[0].id).toBe(visible.id);
  });

  it("hides services and opportunities whose parent is not publicly visible", async () => {
    const hiddenParent = await seedOrganization({
      name: "Hidden Parent Org",
      slug: "hidden-parent",
      nextReviewAt: LONG_PAST,
    });
    await seedService(hiddenParent.id, { title: "Orphaned Service", slug: "orphaned-service" });
    await seedOpportunity(hiddenParent.id, {
      title: "Orphaned Opportunity",
      slug: "orphaned-opportunity",
    });

    const goodParent = await seedOrganization({ name: "Good Parent", slug: "good-parent" });
    await seedService(goodParent.id, { title: "Attached Service", slug: "attached-service" });
    await seedOpportunity(goodParent.id, {
      title: "Attached Opportunity",
      slug: "attached-opportunity",
    });

    expect((await listPublicServices({ q: "", district: "", category: "", deliveryMode: "" })).map((s) => s.slug)).toEqual([
      "attached-service",
    ]);
    expect(
      (
        await listPublicOpportunities({
          q: "",
          district: "",
          type: "",
          classification: "",
          deliveryMode: "",
          includeClosed: false,
        })
      ).map((o) => o.slug),
    ).toEqual(["attached-opportunity"]);
  });

  it("hides a PUBLISHED child when its own latest verification expired", async () => {
    const parent = await seedOrganization({ name: "Parent Org", slug: "parent-org" });
    await seedService(parent.id, { title: "Fresh Service", slug: "fresh-service" });
    await seedService(parent.id, {
      title: "Stale Service",
      slug: "stale-service",
      nextReviewAt: LONG_PAST,
    });
    const results = await listPublicServices({ q: "", district: "", category: "", deliveryMode: "" });
    expect(results.map((service) => service.slug)).toEqual(["fresh-service"]);
  });

  it("returns null for direct slugs of unavailable records", async () => {
    const parent = await seedOrganization();
    const draft = await seedService(parent.id, { status: "DRAFT" });
    await seedService(parent.id, { nextReviewAt: LONG_PAST });
    await seedOrganization({ status: "NEEDS_REVIEW" });
    const archivedOrg = await seedOrganization({ status: "ARCHIVED" });

    expect(await getPublicServiceBySlug(draft.slug)).toBeNull();
    expect(await getPublicServiceBySlug(`demo-service-${counter - 1}`)).toBeNull();
    expect(await getPublicOrganizationBySlug(archivedOrg.slug)).toBeNull();
  });

  it("searches case-insensitively across allowed fields", async () => {
    await seedOrganization({ name: "Sunshine Foundation", slug: "sunshine", description: "Skills programs" });
    await seedOrganization({ name: "River Trust", slug: "river" });

    const results = await listPublicOrganizations({ q: "SUNSHINE", district: "" });
    expect(results).toHaveLength(1);
    expect(results[0].slug).toBe("sunshine");
  });

  it("filters services by category, delivery mode, and district", async () => {
    const parent = await seedOrganization();
    await seedService(parent.id, { category: "PHYSIOTHERAPY", deliveryMode: "IN_PERSON", district: "Dhaka" });
    await seedService(parent.id, { category: "SKILLS_TRAINING", deliveryMode: "REMOTE", district: "Chattogram" });

    const results = await listPublicServices({
      q: "",
      district: "",
      category: "PHYSIOTHERAPY",
      deliveryMode: "",
    });
    expect(results).toHaveLength(1);
    expect(results[0].category).toBe("PHYSIOTHERAPY");

    const remote = await listPublicServices({
      q: "",
      district: "",
      category: "",
      deliveryMode: "REMOTE",
    });
    expect(remote).toHaveLength(1);
    expect(remote[0].district).toBe("Chattogram");
  });

  it("shows open opportunities by default and closed ones only when requested, labelling them", async () => {
    const parent = await seedOrganization();
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await seedOpportunity(parent.id, { slug: "open-opp", deadline: tomorrow });
    await seedOpportunity(parent.id, { slug: "closed-opp", deadline: yesterday });

    const openOnly = await listPublicOpportunities({
      q: "",
      district: "",
      type: "",
      classification: "",
      deliveryMode: "",
      includeClosed: false,
    });
    expect(openOnly.map((opportunity) => opportunity.slug)).toEqual(["open-opp"]);

    const includingClosed = await listPublicOpportunities({
      q: "",
      district: "",
      type: "",
      classification: "",
      deliveryMode: "",
      includeClosed: true,
    });
    expect(includingClosed.map((opportunity) => opportunity.slug)).toEqual(["open-opp", "closed-opp"]);
    expect(includingClosed.find((opportunity) => opportunity.slug === "closed-opp")?.isClosed).toBe(true);

    const closedDetail = await getPublicOpportunityBySlug("closed-opp");
    expect(closedDetail?.isClosed).toBe(true);
  });

  it("enforces the hard result limit for public queries", async () => {
    for (let index = 0; index < 55; index += 1) {
      await seedOrganization({ name: `Bulk Org ${String(index).padStart(2, "0")}`, slug: `bulk-org-${index}` });
    }
    const results = await listPublicOrganizations({ q: "", district: "" });
    expect(results.length).toBeLessThanOrEqual(50);
    expect(results.length).toBe(50);
  });

  it("sorts deterministically with a secondary comparison", async () => {
    const parent = await seedOrganization();
    const sameDay = new Date(Date.now() + 48 * 60 * 60 * 1000);
    await seedOpportunity(parent.id, { slug: "b-alpha", deadline: sameDay });
    await seedOpportunity(parent.id, { slug: "a-beta", deadline: sameDay });

    const results = await listPublicOpportunities({
      q: "",
      district: "",
      type: "",
      classification: "",
      deliveryMode: "",
      includeClosed: false,
    });
    expect(results.map((opportunity) => opportunity.slug)).toEqual(["a-beta", "b-alpha"]);
  });

  it("projects only explicitly public contacts and never internal notes", async () => {
    const organization = await seedOrganization({ slug: "contact-org" });
    await prisma.organizationContact.create({
      data: {
        id: "public-contact",
        organizationId: organization.id,
        name: "Public Desk",
        roleTitle: "Information desk",
        email: "desk@fictional.test",
        phone: "+880000000000",
        isPublic: true,
      },
    });
    await prisma.organizationContact.create({
      data: {
        id: "private-contact",
        organizationId: organization.id,
        name: "Private Person",
        email: "private@fictional.test",
        isPublic: false,
      },
    });
    await prisma.verificationRecord.create({
      data: {
        id: "v-notes",
        organizationId: organization.id,
        status: "REJECTED",
        verifiedById: null,
        internalNotes: "SECRET INTERNAL NOTE",
        nextReviewAt: null,
        createdAt: new Date("2026-07-01T00:00:00.000Z"),
      },
    });
    // A later successful verification keeps the organization publicly visible;
    // the older internal note must still never appear in the projection.
    await prisma.verificationRecord.create({
      data: {
        id: "v-current",
        organizationId: organization.id,
        status: "VERIFIED",
        verifiedAt: VERIFIED_AT,
        nextReviewAt: FAR_FUTURE,
        createdAt: new Date("2026-08-02T00:00:00.000Z"),
      },
    });

    const detail = await getPublicOrganizationBySlug("contact-org");
    expect(detail).not.toBeNull();
    expect(JSON.stringify(detail)).not.toContain("Private Person");
    expect(JSON.stringify(detail)).not.toContain("private@fictional.test");
    expect(JSON.stringify(detail)).not.toContain("SECRET INTERNAL NOTE");
    expect(detail?.sources).toHaveLength(0);
    expect(detail?.verification?.nextReviewAt).toBeTruthy();

    const serialized = JSON.stringify(detail);
    expect(serialized).not.toContain("isPublic");
  });

  it("derives filter vocabularies from currently visible records only", async () => {
    const visible = await seedOrganization({ district: "Khulna" });
    await seedService(visible.id, { category: "VISIBLE_CATEGORY", district: "Barishal" });
    await seedService(visible.id, {
      category: "HIDDEN_CATEGORY",
      status: "DRAFT",
      district: "Rangpur",
    });

    const categories = await listPublicServiceCategories();
    expect(categories).toContain("VISIBLE_CATEGORY");
    expect(categories).not.toContain("HIDDEN_CATEGORY");

    const districts = await listPublicDistricts();
    expect(districts).toContain("Barishal");
    expect(districts).toContain("Khulna");
    expect(districts).not.toContain("Rangpur");
  });

  it("includes organization references for currently visible children only", async () => {
    const parent = await seedOrganization({ slug: "refs-org" });
    await seedService(parent.id, { title: "Listed Service", slug: "listed-service" });
    await seedService(parent.id, { title: "Hidden Service", slug: "hidden-service", status: "UNDER_REVIEW" });
    await seedOpportunity(parent.id, { title: "Listed Opp", slug: "listed-opp" });
    await seedOpportunity(parent.id, {
      title: "Expired Opp",
      slug: "expired-opp",
      deadline: LONG_PAST,
    });

    const { getPublicOrganizationBySlug: getOrg } = await import("./public-repository");
    const detail = await getOrg("refs-org");
    void detail;

    const { listVisibleOrganizationRefs } = await import("./public-repository");
    const refs = await listVisibleOrganizationRefs(parent.id);
    expect(refs.services.map((service) => service.slug)).toEqual(["listed-service"]);
    // Closed opportunities remain readable publicly, so they stay listed
    // (alphabetical title order: "Expired Opp" before "Listed Opp").
    expect(refs.opportunities.map((opportunity) => opportunity.slug)).toEqual(["expired-opp", "listed-opp"]);
  });
});

