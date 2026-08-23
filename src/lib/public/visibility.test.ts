import { describe, expect, it } from "vitest";

import {
  isContentRecordPubliclyVisible,
  isOrganizationPubliclyVisible,
} from "./visibility";

const now = new Date("2026-08-20T10:00:00.000Z");

function verifiedEntity(overrides: Record<string, unknown> = {}) {
  return {
    status: "PUBLISHED",
    verificationRecords: [
      {
        id: "v1",
        status: "VERIFIED",
        createdAt: new Date("2026-08-01T00:00:00.000Z"),
        verifiedAt: new Date("2026-08-01T00:00:00.000Z"),
        nextReviewAt: new Date("2027-08-01T00:00:00.000Z"),
      },
    ],
    ...overrides,
  };
}

describe("centralized public visibility policy", () => {
  it("accepts a published record with a current verification", () => {
    expect(isOrganizationPubliclyVisible(verifiedEntity(), now)).toBe(true);
  });

  it("rejects non-PUBLISHED statuses", () => {
    for (const status of ["DRAFT", "UNDER_REVIEW", "NEEDS_REVIEW", "ARCHIVED"]) {
      expect(isOrganizationPubliclyVisible(verifiedEntity({ status }), now)).toBe(false);
    }
  });

  it("rejects when the latest verification is not VERIFIED even if an older one was", () => {
    const entity = verifiedEntity({
      verificationRecords: [
        {
          id: "old",
          status: "VERIFIED",
          createdAt: new Date("2026-07-01T00:00:00.000Z"),
          verifiedAt: new Date("2026-07-01T00:00:00.000Z"),
          nextReviewAt: new Date("2027-07-01T00:00:00.000Z"),
        },
        {
          id: "newest",
          status: "REJECTED",
          createdAt: new Date("2026-08-02T00:00:00.000Z"),
          verifiedAt: null,
          nextReviewAt: null,
        },
      ],
    });
    expect(isOrganizationPubliclyVisible(entity, now)).toBe(false);
  });

  it("rejects when latest verification has an expired next-review date (injectable clock)", () => {
    const entity = verifiedEntity({
      verificationRecords: [
        {
          id: "v1",
          status: "VERIFIED",
          createdAt: new Date("2026-01-01T00:00:00.000Z"),
          verifiedAt: new Date("2026-01-01T00:00:00.000Z"),
          nextReviewAt: new Date("2026-08-20T09:59:59.000Z"),
        },
      ],
    });
    expect(isOrganizationPubliclyVisible(entity, now)).toBe(false);
  });

  it("accepts at exactly the boundary instant is false; strictly future required", () => {
    const boundary = new Date("2026-08-20T10:00:00.000Z");
    const entity = verifiedEntity({
      verificationRecords: [
        {
          id: "v1",
          status: "VERIFIED",
          createdAt: boundary,
          verifiedAt: boundary,
          nextReviewAt: boundary,
        },
      ],
    });
    expect(isOrganizationPubliclyVisible(entity, now)).toBe(false);
  });

  it("rejects records without any verification", () => {
    expect(
      isOrganizationPubliclyVisible(
        verifiedEntity({ verificationRecords: [] }),
        now,
      ),
    ).toBe(false);
  });

  it("requires the parent organization to be visible for services/opportunities", () => {
    const hiddenParent = verifiedEntity({
      organization: { status: "NEEDS_REVIEW", verificationRecords: [] },
    });
    expect(isContentRecordPubliclyVisible(hiddenParent, now)).toBe(false);

    const archivedParent = verifiedEntity({
      organization: { status: "ARCHIVED", verificationRecords: [] },
    });
    expect(isContentRecordPubliclyVisible(archivedParent, now)).toBe(false);
  });

  it("hides a child whose own verification expired even though its parent is fine", () => {
    const staleChild = verifiedEntity({
      organization: verifiedEntity(),
      verificationRecords: [
        {
          id: "v-child",
          status: "VERIFIED",
          createdAt: new Date("2026-01-01T00:00:00.000Z"),
          verifiedAt: new Date("2026-01-01T00:00:00.000Z"),
          nextReviewAt: new Date("2026-02-01T00:00:00.000Z"),
        },
      ],
    });
    expect(isContentRecordPubliclyVisible(staleChild, now)).toBe(false);
  });

  it("hides a child with no parent relation", () => {
    expect(isContentRecordPubliclyVisible(verifiedEntity(), now)).toBe(false);
  });

  it("selects the deterministic latest verification using shared ordering", async () => {
    const { latestVerificationRecord } = await import("@/lib/admin/verification-ordering");
    const older = {
      id: "a-old",
      status: "VERIFIED",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    };
    const newer = {
      id: "z-new",
      status: "PENDING",
      createdAt: new Date("2026-06-01T00:00:00.000Z"),
    };
    expect(latestVerificationRecord([older, newer])?.id).toBe("z-new");
    // Identical timestamps fall back to a stable ID tie-breaker.
    const tieA = { id: "aaa", status: "PENDING", createdAt: new Date("2026-06-01T00:00:00.000Z") };
    const tieB = { id: "bbb", status: "VERIFIED", createdAt: new Date("2026-06-01T00:00:00.000Z") };
    expect(latestVerificationRecord([tieA, tieB])?.id).toBe("bbb");
  });
});
