import { describe, expect, it } from "vitest";

import {
  evaluatePublicationReadiness,
  generalUnverifiedLabel,
} from "@/lib/admin/publication-guard";

const NOW = new Date("2026-08-21T12:00:00.000Z");

function buildOrganizationInput(overrides: Partial<Parameters<typeof evaluatePublicationReadiness>[0]> = {}) {
  return {
    entityType: "ORGANIZATION" as const,
    now: NOW,
    entity: {
      name: "Fictional Demonstration Organization",
      description: "A clearly fictional organization used only for automated testing.",
    },
    organizationExists: true,
    websiteUrl: "https://example.invalid",
    hasPublicContact: false,
    sources: [
      {
        url: "https://example.invalid/source",
        title: "Fictional source",
        accessedAt: new Date("2026-08-20T00:00:00.000Z"),
      },
    ],
    verificationRecords: [
      {
        status: "VERIFIED",
        verifiedById: "admin-1",
        verifiedAt: new Date("2026-08-20T12:00:00.000Z"),
        nextReviewAt: new Date("2026-09-20T00:00:00.000Z"),
      },
    ],
    ...overrides,
  };
}

describe("publication guard: shared content rules", () => {
  it("accepts fully evidenced organizations", () => {
    const result = evaluatePublicationReadiness(buildOrganizationInput());
    expect(result.ok).toBe(true);
    expect(result.problems).toEqual([]);
  });

  it("requires a name and a description", () => {
    const result = evaluatePublicationReadiness(
      buildOrganizationInput({ entity: { name: "", description: "" } }),
    );
    expect(result.ok).toBe(false);
    expect(result.problems.map((problem) => problem.field)).toContain("name");
    expect(result.problems.map((problem) => problem.field)).toContain("description");
  });

  it("requires at least one source reference", () => {
    const result = evaluatePublicationReadiness(buildOrganizationInput({ sources: [] }));
    expect(result.ok).toBe(false);
    expect(result.problems.some((problem) => /at least one source/i.test(problem.message))).toBe(true);
  });

  it("requires reachable contact or access information (public contact or website)", () => {
    const result = evaluatePublicationReadiness(
      buildOrganizationInput({ websiteUrl: null, hasPublicContact: false }),
    );
    expect(result.ok).toBe(false);

    const withPublicContact = evaluatePublicationReadiness(
      buildOrganizationInput({ websiteUrl: null, hasPublicContact: true }),
    );
    expect(withPublicContact.ok).toBe(true);
  });

  it("requires a successful verification record", () => {
    const result = evaluatePublicationReadiness(
      buildOrganizationInput({
        verificationRecords: [
          { status: "REJECTED", verifiedById: null, verifiedAt: null, nextReviewAt: null },
        ],
      }),
    );
    expect(result.ok).toBe(false);
    expect(result.problems.some((problem) => /successful verification/i.test(problem.message))).toBe(true);
  });

  it("rejects a verification date in the future", () => {
    const result = evaluatePublicationReadiness(
      buildOrganizationInput({
        sources: [
          { url: "https://example.invalid/source", title: "Fictional source", accessedAt: new Date("2026-08-22T00:00:00.000Z") },
        ],
        verificationRecords: [
          {
            status: "VERIFIED",
            verifiedById: "admin-1",
            verifiedAt: new Date("2026-08-25T12:00:00.000Z"),
            nextReviewAt: new Date("2026-09-20T00:00:00.000Z"),
          },
        ],
      }),
    );
    expect(result.ok).toBe(false);
    expect(result.problems.map((problem) => problem.message).join(" ")).toMatch(/future/i);
  });

  it("rejects source chronology where an access date follows the verification date", () => {
    const result = evaluatePublicationReadiness(
      buildOrganizationInput({
        sources: [
          { url: "https://example.invalid/late", title: "Fictional late source", accessedAt: new Date("2026-08-21T00:00:00.000Z") },
        ],
        verificationRecords: [
          {
            status: "VERIFIED",
            verifiedById: "admin-1",
            verifiedAt: new Date("2026-08-20T12:00:00.000Z"),
            nextReviewAt: new Date("2026-09-20T00:00:00.000Z"),
          },
        ],
      }),
    );
    expect(result.ok).toBe(false);
    expect(result.problems.map((problem) => problem.message).join(" ")).toMatch(/earlier than or equal/i);
  });

  it("rejects a next review date that is not in the future", () => {
    const result = evaluatePublicationReadiness(
      buildOrganizationInput({
        verificationRecords: [
          {
            status: "VERIFIED",
            verifiedById: "admin-1",
            verifiedAt: new Date("2026-08-20T12:00:00.000Z"),
            nextReviewAt: new Date("2026-08-21T00:00:00.000Z"),
          },
        ],
      }),
    );
    expect(result.ok).toBe(false);
    expect(result.problems.map((problem) => problem.message).join(" ")).toMatch(/next review date must be in the future/i);
  });
});

describe("publication guard: service rules", () => {
  function buildServiceInput(overrides: Partial<Parameters<typeof evaluatePublicationReadiness>[0]> = {}) {
    return buildOrganizationInput({
      entityType: "SERVICE",
      entity: {
        title: "Fictional Skill Training",
        summary: "A fictional training summary.",
        description: "A fictional training description.",
        category: "SKILLS_TRAINING",
      },
      websiteUrl: null,
      ...overrides,
    });
  }

  it("accepts a complete service tied to an existing organization", () => {
    expect(evaluatePublicationReadiness(buildServiceInput()).ok).toBe(true);
  });

  it("requires the organization relationship to exist", () => {
    const result = evaluatePublicationReadiness(buildServiceInput({ organizationExists: false }));
    expect(result.ok).toBe(false);
    expect(result.problems.map((problem) => problem.field)).toContain("organizationId");
  });

  it("requires a category", () => {
    const result = evaluatePublicationReadiness(
      buildServiceInput({ entity: { title: "Fictional Training", summary: "Summary.", description: "Description.", category: null } }),
    );
    expect(result.ok).toBe(false);
    expect(result.problems.map((problem) => problem.field)).toContain("category");
  });
});

describe("publication guard: opportunity rules", () => {
  function buildOpportunityInput(overrides: Partial<Parameters<typeof evaluatePublicationReadiness>[0]> = {}) {
    return buildOrganizationInput({
      entityType: "OPPORTUNITY",
      entity: {
        title: "Fictional Scholarship",
        summary: "A fictional scholarship summary.",
        description: "A fictional scholarship description.",
        inclusionClassification: "GENERAL_UNVERIFIED",
      },
      websiteUrl: null,
      ...overrides,
    });
  }

  it.each([
    ["the day before the deadline", "2026-08-31T12:00:00.000Z", true],
    ["the deadline day in Bangladesh", "2026-09-01T02:00:00.000Z", true],
    ["the final full second of the Bangladesh deadline day", "2026-09-01T17:59:59.000Z", true],
    ["the boundary millisecond itself", "2026-09-01T17:59:59.999Z", false],
    ["immediately after the Bangladesh deadline day ends", "2026-09-01T18:00:00.000Z", false],
  ])("evaluates expiry %s", (_label, nowIso, publishable) => {
    // Deadline stored as the last millisecond of Sept 1 in Asia/Dhaka.
    const result = evaluatePublicationReadiness(
      buildOpportunityInput({ now: new Date(nowIso), entity: { title: "T", summary: "S is long.", description: "D", deadline: new Date("2026-09-01T17:59:59.999Z"), inclusionClassification: "GENERAL_UNVERIFIED" } }),
    );
    expect(result.ok).toBe(publishable);
    if (!publishable) {
      expect(result.problems.map((problem) => problem.message).join(" ")).toMatch(/deadline has already passed/i);
    }
  });

  it("allows opportunities without a deadline while their verification window is valid", () => {
    const result = evaluatePublicationReadiness(
      buildOpportunityInput({
        now: new Date("2026-08-25T00:00:00.000Z"),
        entity: { title: "T", summary: "S is long.", description: "D", deadline: null, inclusionClassification: "GENERAL_UNVERIFIED" },
      }),
    );
    expect(result.ok).toBe(true);
  });

  it("blocks disability-inclusive classifications without an evidence summary", () => {
    for (const classification of ["PWD_RESERVED", "EXPLICITLY_INCLUSIVE"] as const) {
      const result = evaluatePublicationReadiness(
        buildOpportunityInput({ entity: { title: "T", summary: "S is long.", description: "D", inclusionClassification: classification } }),
      );
      expect(result.ok).toBe(false);
      expect(result.problems.map((problem) => problem.message).join(" ")).toMatch(/inclusion evidence summary/i);
    }
  });

  it("accepts disability-inclusive classifications when the evidence summary exists", () => {
    const result = evaluatePublicationReadiness(
      buildOpportunityInput({
        entity: {
          title: "T",
          summary: "S is long.",
          description: "D",
          inclusionClassification: "EXPLICITLY_INCLUSIVE",
          disabilityEligibilitySummary: "The fictional source states disabled candidates are encouraged to apply.",
        },
      }),
    );
    expect(result.ok).toBe(true);
  });

  it("never labels GENERAL_UNVERIFIED as disability-specific", () => {
    expect(generalUnverifiedLabel).toBe("General (unverified)");
    expect(generalUnverifiedLabel.toLowerCase()).not.toContain("disab");
  });
});

describe("publication guard: verification ordering determinism", () => {
  const sharedTimestamp = new Date("2026-08-20T12:00:00.000Z");

  function staleReview(id: string) {
    return {
      id,
      status: "VERIFIED",
      verifiedById: "admin-1",
      verifiedAt: sharedTimestamp,
      createdAt: sharedTimestamp,
      nextReviewAt: new Date("2026-08-21T00:00:00.000Z"),
    };
  }

  function currentReview(id: string) {
    return {
      id,
      status: "VERIFIED",
      verifiedById: "admin-2",
      verifiedAt: sharedTimestamp,
      createdAt: sharedTimestamp,
      nextReviewAt: new Date("2026-09-20T00:00:00.000Z"),
    };
  }

  it("selects the same latest verification when two records share the primary timestamp, regardless of input order", () => {
    const newerIdFirst = evaluatePublicationReadiness(
      buildOrganizationInput({
        verificationRecords: [currentReview("ver-b"), staleReview("ver-a")],
      }),
    );
    expect(newerIdFirst.ok).toBe(true);

    const newerIdLast = evaluatePublicationReadiness(
      buildOrganizationInput({
        verificationRecords: [staleReview("ver-a"), currentReview("ver-b")],
      }),
    );
    expect(newerIdLast.ok).toBe(true);
  });

  it("blocks publication when the deterministically selected latest review is stale", () => {
    const result = evaluatePublicationReadiness(
      buildOrganizationInput({
        verificationRecords: [currentReview("ver-a"), staleReview("ver-b")],
      }),
    );
    expect(result.ok).toBe(false);
    expect(result.problems.map((problem) => problem.message).join(" ")).toMatch(
      /next review date must be in the future/i,
    );
  });
});
