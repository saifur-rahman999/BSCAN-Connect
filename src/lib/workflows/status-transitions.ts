export const contentStatuses = [
  "DRAFT",
  "UNDER_REVIEW",
  "PUBLISHED",
  "NEEDS_REVIEW",
  "ARCHIVED",
] as const;

export type ContentStatus = (typeof contentStatuses)[number];

export const contentTransitions: Record<ContentStatus, readonly ContentStatus[]> = {
  DRAFT: ["UNDER_REVIEW", "ARCHIVED"],
  UNDER_REVIEW: ["PUBLISHED", "DRAFT", "ARCHIVED"],
  PUBLISHED: ["NEEDS_REVIEW", "ARCHIVED"],
  NEEDS_REVIEW: ["UNDER_REVIEW", "ARCHIVED"],
  ARCHIVED: ["DRAFT"],
};

export const referralStatuses = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "MORE_INFORMATION_REQUIRED",
  "REFERRED",
  "ORGANIZATION_CONTACTED",
  "ACCEPTED",
  "DECLINED",
  "COMPLETED",
  "CANCELLED",
] as const;

export type ReferralStatus = (typeof referralStatuses)[number];

export const referralTransitions: Record<ReferralStatus, readonly ReferralStatus[]> = {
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

export const applicationStatuses = [
  "INTERESTED",
  "PREPARING",
  "APPLIED",
  "UNDER_REVIEW",
  "INTERVIEW_OR_ASSESSMENT",
  "OFFERED",
  "ACCEPTED",
  "REJECTED",
  "DECLINED_BY_USER",
  "WITHDRAWN",
] as const;

export type ApplicationStatus = (typeof applicationStatuses)[number];

export const applicationTransitions: Record<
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

export function canTransition<TStatus extends string>(
  transitions: Record<TStatus, readonly TStatus[]>,
  from: TStatus,
  to: TStatus,
) {
  return transitions[from].includes(to);
}
