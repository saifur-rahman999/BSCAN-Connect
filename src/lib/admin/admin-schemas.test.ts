import { describe, expect, it } from "vitest";

import {
  contactsArraySchema,
  organizationCreateSchema,
  organizationUpdateSchema,
  opportunityCreateSchema,
  opportunityTypeValues,
  sourceCreateSchema,
  serviceCreateSchema,
  verificationCreateSchema,
} from "@/lib/admin/admin-schemas";
import { computeMaterialChanges } from "@/lib/admin/material-fields";

const validOrganization = {
  name: "Fictional Demonstration Organization",
  description: "A clearly fictional organization used only for automated testing.",
  websiteUrl: "https://example.invalid",
  contacts: [],
};

describe("strict validation", () => {
  it("rejects unknown keys on the top-level object", () => {
    const result = organizationCreateSchema.safeParse({
      ...validOrganization,
      isAdmin: true,
    });

    expect(result.success).toBe(false);
  });

  it("rejects unknown keys inside nested contact entries", () => {
    const result = organizationCreateSchema.safeParse({
      ...validOrganization,
      contacts: [
        {
          name: "Fictional Contact",
          isPublic: false,
          internalRating: 5,
        },
      ],
    });

    expect(result.success).toBe(false);
  });

  it("rejects unknown keys in service and opportunity schemas", () => {
    const baseService = {
      organizationId: "org-1",
      title: "Fictional Service",
      summary: "A fictional summary long enough to pass.",
      description: "A fictional description long enough to pass.",
      category: "OTHER",
    };
    expect(serviceCreateSchema.safeParse({ ...baseService, slug: "injected" }).success).toBe(false);

    const baseOpportunity = {
      organizationId: "org-1",
      type: "EMPLOYMENT",
      title: "Fictional Opportunity",
      summary: "A fictional summary long enough to pass.",
      description: "A fictional description long enough to pass.",
    };
    expect(
      opportunityCreateSchema.safeParse({ ...baseOpportunity, status: "PUBLISHED" }).success,
    ).toBe(false);
  });

  it("enforces bounded lengths for the new Phase 1 fields", () => {
    expect(
      organizationCreateSchema.safeParse({
        ...validOrganization,
        organizationType: "x".repeat(101),
      }).success,
    ).toBe(false);
    expect(
      organizationCreateSchema.safeParse({
        ...validOrganization,
        organizationType: "x".repeat(100),
      }).success,
    ).toBe(true);
    expect(
      organizationCreateSchema.safeParse({
        ...validOrganization,
        serviceAreaSummary: "x".repeat(501),
      }).success,
    ).toBe(false);
    expect(
      organizationCreateSchema.safeParse({
        ...validOrganization,
        accessibilitySummary: "x".repeat(1501),
      }).success,
    ).toBe(false);
    expect(
      opportunityCreateSchema.safeParse({
        organizationId: "org-1",
        type: "EMPLOYMENT",
        title: "Fictional Opportunity",
        summary: "A fictional summary long enough to pass.",
        description: "A fictional description.",
        eligibilitySummary: "x".repeat(2001),
      }).success,
    ).toBe(false);
  });

  it("normalizes surrounding whitespace and empties optional strings to null", () => {
    const result = organizationCreateSchema.parse({
      ...validOrganization,
      websiteUrl: "   ",
      organizationType: "  NGO  ",
    });

    expect(result.websiteUrl).toBeNull();
    expect(result.organizationType).toBe("NGO");
  });

  it("lowercases contact emails and rejects invalid ones", () => {
    const good = contactsArraySchema.parse([
      { name: "Contact", email: "  Person@Example.INVALID ", isPublic: false },
    ]);
    expect(good[0].email).toBe("person@example.invalid");

    const bad = organizationCreateSchema.safeParse({
      ...validOrganization,
      contacts: [{ name: "Contact", email: "not-an-email", isPublic: false }],
    });
    expect(bad.success).toBe(false);
  });

  it("rejects duplicate identical contact entries within one submission", () => {
    const result = organizationCreateSchema.safeParse({
      ...validOrganization,
      contacts: [
        { name: "Same Contact", isPublic: false },
        { name: "Same Contact", isPublic: false },
      ],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(JSON.stringify(result.error.issues[0].path)).toContain("contacts");
    }
  });

  it.each([
    "javascript:alert(1)",
    "data:text/html,test",
    "ftp://example.invalid/file",
    "https://user:pass@example.invalid/source",
  ])("rejects unsafe or credentialed URL %j", (url) => {
    expect(organizationCreateSchema.safeParse({ ...validOrganization, websiteUrl: url }).success).toBe(false);
  });

  it("rejects malformed structured dates", () => {
    const result = opportunityCreateSchema.safeParse({
      organizationId: "org-1",
      type: "EMPLOYMENT",
      title: "Fictional Opportunity",
      summary: "A fictional summary long enough to pass.",
      description: "A fictional description.",
      deadline: "09/01/2026",
    });
    expect(result.success).toBe(false);

    const badSourceDate = sourceCreateSchema.safeParse({
      url: "https://example.invalid/source",
      title: "Fictional Source",
      accessedAt: "2026-08-20",
      sourceDate: "20/08/2026",
    });
    expect(badSourceDate.success).toBe(false);
  });

  it("requires a valid organization reference field shape and rejects an empty one", () => {
    const result = serviceCreateSchema.safeParse({
      organizationId: "",
      title: "Fictional Service",
      summary: "A fictional summary long enough to pass.",
      description: "A fictional description long enough to pass.",
      category: "OTHER",
    });
    expect(result.success).toBe(false);
  });

  it("keeps opportunity types limited to the shared generalized enum", () => {
    expect([...opportunityTypeValues]).toEqual(["EMPLOYMENT", "EDUCATION", "TRAINING", "SCHOLARSHIP"]);
    expect(
      opportunityCreateSchema.safeParse({
        organizationId: "org-1",
        type: "MARRIAGE",
        title: "Fictional Opportunity",
        summary: "A fictional summary long enough to pass.",
        description: "A fictional description.",
      }).success,
    ).toBe(false);
  });
});

describe("verification input rules", () => {
  it("requires a next review date for a verified outcome", () => {
    const result = verificationCreateSchema.safeParse({
      status: "VERIFIED",
      verifiedAt: "2026-08-20",
      nextReviewAt: "",
    });
    expect(result.success).toBe(false);
  });

  it("forbids next review dates on non-verified outcomes", () => {
    const result = verificationCreateSchema.safeParse({
      status: "REJECTED",
      verifiedAt: "2026-08-20",
      nextReviewAt: "2026-10-01",
    });
    expect(result.success).toBe(false);
  });

  it("requires the next review date to follow the verification date", () => {
    const sameDay = verificationCreateSchema.safeParse({
      status: "VERIFIED",
      verifiedAt: "2026-08-20",
      nextReviewAt: "2026-08-20",
    });
    expect(sameDay.success).toBe(false);

    const later = verificationCreateSchema.safeParse({
      status: "VERIFIED",
      verifiedAt: "2026-08-20",
      nextReviewAt: "2026-09-20",
    });
    expect(later.success).toBe(true);
  });

  it("bounds the internal notes length", () => {
    const result = verificationCreateSchema.safeParse({
      status: "VERIFIED",
      verifiedAt: "2026-08-20",
      nextReviewAt: "2026-09-20",
      internalNotes: "x".repeat(4001),
    });
    expect(result.success).toBe(false);
  });
});

describe("update concurrency tokens", () => {
  it("rejects update payloads without a strict ISO timestamp token", () => {
    const result = organizationUpdateSchema.safeParse({
      updatedAt: "NEW_RECORD",
      ...validOrganization,
    });
    expect(result.success).toBe(false);
  });

  it("accepts a strict offset ISO timestamp", () => {
    const result = organizationUpdateSchema.safeParse({
      updatedAt: new Date().toISOString(),
      ...validOrganization,
    });
    expect(result.success).toBe(true);
  });
});

describe("material change classification", () => {
  it("ignores whitespace-only differences but reports real content changes", () => {
    const current = {
      name: "Fictional Organization",
      description: "Description",
      accessibilitySummary: null,
      division: "Dhaka ",
    };
    const submitted = {
      name: " Fictional Organization ",
      description: "Changed description",
      accessibilitySummary: "",
      division: "Dhaka",
    };

    const changes = computeMaterialChanges("ORGANIZATION", current, submitted);

    expect(changes).toEqual(["description"]);
  });

  it("compares deadline instants by time, not object identity", () => {
    const changes = computeMaterialChanges(
      "OPPORTUNITY",
      { deadline: new Date("2026-09-01T17:59:59.999Z") },
      { deadline: new Date("2026-09-01T17:59:59.999Z") },
    );
    expect(changes).toEqual([]);
  });
});
