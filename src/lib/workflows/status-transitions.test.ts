import { describe, expect, it } from "vitest";

import {
  applicationStatuses,
  applicationTransitions,
  canTransition,
  contentStatuses,
  contentTransitions,
  referralStatuses,
  referralTransitions,
  type ApplicationStatus,
  type ContentStatus,
  type ReferralStatus,
} from "@/lib/workflows/status-transitions";

const expectedContentTransitions: Record<ContentStatus, readonly ContentStatus[]> = {
  DRAFT: ["UNDER_REVIEW", "ARCHIVED"],
  UNDER_REVIEW: ["PUBLISHED", "DRAFT", "ARCHIVED"],
  PUBLISHED: ["NEEDS_REVIEW", "ARCHIVED"],
  NEEDS_REVIEW: ["UNDER_REVIEW", "ARCHIVED"],
  ARCHIVED: ["DRAFT"],
};

const expectedReferralTransitions: Record<ReferralStatus, readonly ReferralStatus[]> = {
  SUBMITTED: ["UNDER_REVIEW", "CANCELLED"],
  UNDER_REVIEW: [
    "MORE_INFORMATION_REQUIRED",
    "REFERRED",
    "DECLINED",
    "CANCELLED",
  ],
  MORE_INFORMATION_REQUIRED: ["UNDER_REVIEW", "CANCELLED"],
  REFERRED: ["ORGANIZATION_CONTACTED", "DECLINED", "CANCELLED"],
  ORGANIZATION_CONTACTED: ["ACCEPTED", "DECLINED", "CANCELLED"],
  ACCEPTED: ["COMPLETED", "CANCELLED"],
  DECLINED: [],
  COMPLETED: [],
  CANCELLED: [],
};

const expectedApplicationTransitions: Record<
  ApplicationStatus,
  readonly ApplicationStatus[]
> = {
  INTERESTED: ["PREPARING", "APPLIED", "WITHDRAWN"],
  PREPARING: ["APPLIED", "WITHDRAWN"],
  APPLIED: [
    "UNDER_REVIEW",
    "INTERVIEW_OR_ASSESSMENT",
    "OFFERED",
    "REJECTED",
    "WITHDRAWN",
  ],
  UNDER_REVIEW: [
    "INTERVIEW_OR_ASSESSMENT",
    "OFFERED",
    "REJECTED",
    "WITHDRAWN",
  ],
  INTERVIEW_OR_ASSESSMENT: ["OFFERED", "REJECTED", "WITHDRAWN"],
  OFFERED: ["ACCEPTED", "DECLINED_BY_USER"],
  ACCEPTED: [],
  REJECTED: [],
  DECLINED_BY_USER: [],
  WITHDRAWN: [],
};

function expectCompleteTransitionMatrix<TStatus extends string>(
  statuses: readonly TStatus[],
  actual: Record<TStatus, readonly TStatus[]>,
  expected: Record<TStatus, readonly TStatus[]>,
) {
  expect(Object.keys(actual).sort()).toEqual([...statuses].sort());
  expect(Object.keys(expected).sort()).toEqual([...statuses].sort());

  for (const from of statuses) {
    expect(actual[from]).toEqual(expected[from]);

    for (const to of statuses) {
      expect(canTransition(actual, from, to)).toBe(expected[from].includes(to));
    }
  }
}

function expectNoSelfTransitions<TStatus extends string>(
  statuses: readonly TStatus[],
  transitions: Record<TStatus, readonly TStatus[]>,
) {
  for (const status of statuses) {
    expect(canTransition(transitions, status, status)).toBe(false);
  }
}

describe("status transition policies", () => {
  it("matches every documented content transition and rejects every other edge", () => {
    expectCompleteTransitionMatrix(
      contentStatuses,
      contentTransitions,
      expectedContentTransitions,
    );
  });

  it("matches every documented referral transition and rejects every other edge", () => {
    expectCompleteTransitionMatrix(
      referralStatuses,
      referralTransitions,
      expectedReferralTransitions,
    );
  });

  it("matches every documented application transition and rejects every other edge", () => {
    expectCompleteTransitionMatrix(
      applicationStatuses,
      applicationTransitions,
      expectedApplicationTransitions,
    );
  });

  it("rejects every self-transition", () => {
    expectNoSelfTransitions(contentStatuses, contentTransitions);
    expectNoSelfTransitions(referralStatuses, referralTransitions);
    expectNoSelfTransitions(applicationStatuses, applicationTransitions);
  });

  it.each(["DECLINED", "COMPLETED", "CANCELLED"] as const)(
    "keeps referral terminal state %s terminal",
    (status) => {
      expect(referralTransitions[status]).toEqual([]);
    },
  );

  it.each(["ACCEPTED", "REJECTED", "DECLINED_BY_USER", "WITHDRAWN"] as const)(
    "keeps application terminal state %s terminal",
    (status) => {
      expect(applicationTransitions[status]).toEqual([]);
    },
  );

  it("requires an offered application to be accepted or declined by the user", () => {
    expect(applicationTransitions.OFFERED).toEqual(["ACCEPTED", "DECLINED_BY_USER"]);
  });

  it("does not allow an applied application to jump directly to accepted", () => {
    expect(canTransition(applicationTransitions, "APPLIED", "ACCEPTED")).toBe(false);
  });
});
