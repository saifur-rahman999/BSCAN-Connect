import { describe, expect, it } from "vitest";

import {
  createVerifiedPublicationEvidenceSchema,
  sourceReferenceInputSchema,
  toPublicVerificationSummary,
} from "@/lib/validation/publication";

const currentTime = new Date("2026-08-21T12:00:00.000Z");
const fixedClock = () => currentTime;
const publicationSchema = createVerifiedPublicationEvidenceSchema(fixedClock);

function createEvidence(overrides: {
  sourceUrl?: string;
  accessedAt?: Date;
  verifiedAt?: Date;
  nextReviewAt?: Date;
  verifiedById?: string;
} = {}) {
  return {
    sources: [
      {
        url: overrides.sourceUrl ?? "https://example.invalid/source",
        title: "Fictional test source",
        accessedAt: overrides.accessedAt ?? new Date("2026-08-20T08:00:00.000Z"),
      },
    ],
    verification: {
      status: "VERIFIED",
      verifiedById: overrides.verifiedById ?? "local-admin-id",
      verifiedAt: overrides.verifiedAt ?? new Date("2026-08-20T12:00:00.000Z"),
      nextReviewAt: overrides.nextReviewAt ?? new Date("2026-09-20T12:00:00.000Z"),
      internalNotes: "Private test-only note",
    },
  };
}

function parseSourceUrl(url: string) {
  return sourceReferenceInputSchema.safeParse({
    url,
    title: "Fictional test source",
    accessedAt: new Date("2026-08-20T08:00:00.000Z"),
  });
}

describe("public source URL validation", () => {
  it.each([
    "https://example.invalid/source",
    "http://example.invalid/source",
  ])("accepts a public web source URL: %s", (url) => {
    expect(parseSourceUrl(url).success).toBe(true);
  });

  it.each([
    "javascript:alert(1)",
    "data:text/html,test",
    "file:///private/source.txt",
    "ftp://example.invalid/source",
  ])("rejects a non-web source URL: %s", (url) => {
    const result = parseSourceUrl(url);

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(/http: or https:/i);
  });

  it("rejects embedded URL credentials", () => {
    const result = parseSourceUrl("https://user:password@example.invalid/source");

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(/username or password/i);
  });

  it("rejects a malformed URL", () => {
    const result = parseSourceUrl("not a URL");

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(/valid absolute URL/i);
  });
});

describe("publication evidence chronology", () => {
  it("accepts valid currently verified evidence", () => {
    expect(publicationSchema.safeParse(createEvidence()).success).toBe(true);
  });

  it("accepts the access and verification dates at the same instant", () => {
    const sameTime = new Date("2026-08-20T12:00:00.000Z");

    expect(
      publicationSchema.safeParse(
        createEvidence({ accessedAt: sameTime, verifiedAt: sameTime }),
      ).success,
    ).toBe(true);
  });

  it("rejects a future access date", () => {
    const result = publicationSchema.safeParse(
      createEvidence({
        accessedAt: new Date("2026-08-22T08:00:00.000Z"),
        verifiedAt: new Date("2026-08-21T12:00:00.000Z"),
      }),
    );

    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.message)).toContain(
      "Access date cannot be in the future.",
    );
  });

  it("rejects a future verification date", () => {
    const result = publicationSchema.safeParse(
      createEvidence({ verifiedAt: new Date("2026-08-22T12:00:00.000Z") }),
    );

    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.message)).toContain(
      "Verification date cannot be in the future.",
    );
  });

  it("rejects an access date later than the verification date", () => {
    const result = publicationSchema.safeParse(
      createEvidence({
        accessedAt: new Date("2026-08-20T12:00:00.000Z"),
        verifiedAt: new Date("2026-08-20T08:00:00.000Z"),
      }),
    );

    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.message)).toContain(
      "Access date must be earlier than or equal to the verification date.",
    );
  });

  it("rejects a next review date earlier than the verification date", () => {
    const result = publicationSchema.safeParse(
      createEvidence({ nextReviewAt: new Date("2026-08-19T12:00:00.000Z") }),
    );

    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.message)).toContain(
      "Next review date must be later than the verification date.",
    );
  });

  it("rejects a past next review date even when it follows verification", () => {
    const result = publicationSchema.safeParse(
      createEvidence({
        verifiedAt: new Date("2026-08-19T12:00:00.000Z"),
        nextReviewAt: new Date("2026-08-20T12:00:00.000Z"),
      }),
    );

    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.message)).toContain(
      "Next review date must be in the future for evidence to be currently verified.",
    );
  });

  it.each([
    ["accessedAt", { accessedAt: new Date("invalid") }],
    ["verifiedAt", { verifiedAt: new Date("invalid") }],
    ["nextReviewAt", { nextReviewAt: new Date("invalid") }],
  ])("rejects an invalid %s date", (_field, overrides) => {
    expect(publicationSchema.safeParse(createEvidence(overrides)).success).toBe(false);
  });

  it("rejects publication evidence without a source", () => {
    const evidence = createEvidence();
    const result = publicationSchema.safeParse({ ...evidence, sources: [] });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(/at least one source/i);
  });

  it("rejects publication evidence without a verifier", () => {
    const result = publicationSchema.safeParse(createEvidence({ verifiedById: "" }));

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(/verifier is required/i);
  });

  it("rejects publication evidence without a next review date", () => {
    const evidence = createEvidence();
    const result = publicationSchema.safeParse({
      ...evidence,
      verification: { ...evidence.verification, nextReviewAt: undefined },
    });

    expect(result.success).toBe(false);
  });
});

describe("public verification summary", () => {
  it("never returns internal verification notes", () => {
    const publicSummary = toPublicVerificationSummary(createEvidence(), fixedClock);

    expect(publicSummary).not.toHaveProperty("internalNotes");
    expect(JSON.stringify(publicSummary)).not.toContain("Private test-only note");
  });

  it("revalidates source URLs before returning a public summary", () => {
    expect(() =>
      toPublicVerificationSummary(
        createEvidence({ sourceUrl: "javascript:alert(1)" }),
        fixedClock,
      ),
    ).toThrow();
  });
});
