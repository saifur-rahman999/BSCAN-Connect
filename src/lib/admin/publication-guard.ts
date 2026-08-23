import { createVerifiedPublicationEvidenceSchema } from "@/lib/validation/publication";
import { isOpportunityExpired } from "@/lib/admin/deadline";
import { latestVerificationRecord } from "@/lib/admin/verification-ordering";
import type { AdminEntityType } from "@/lib/admin/material-fields";

export const generalUnverifiedLabel = "General (unverified)";

export const inclusionClassificationLabels = {
  PWD_RESERVED: "Reserved for persons with disabilities",
  EXPLICITLY_INCLUSIVE: "Explicitly inclusive of persons with disabilities",
  GENERAL_UNVERIFIED: generalUnverifiedLabel,
} as const;

export type PublicationProblem = {
  field?: string;
  message: string;
};

export type PublicationReadinessResult = {
  ok: boolean;
  problems: PublicationProblem[];
};

export type GuardSource = {
  url: string;
  title: string;
  accessedAt: Date;
};

export type GuardVerification = {
  id?: string;
  status: string;
  verifiedById: string | null;
  verifiedAt: Date | null;
  nextReviewAt: Date | null;
  createdAt?: Date;
};

export class PublicationBlockedError extends Error {
  readonly problems: PublicationProblem[];
  constructor(problems: PublicationProblem[]) {
    super(
      `This record cannot be published yet. ${problems
        .map((problem) => problem.message)
        .join(" ")}`,
    );
    this.name = "PublicationBlockedError";
    this.problems = problems;
  }
}

export type PublicationGuardInput = {
  entityType: AdminEntityType;
  now: Date;
  entity: {
    name?: string | null;
    title?: string | null;
    description?: string | null;
    summary?: string | null;
    category?: string | null;
    deadline?: Date | null;
    activeFrom?: Date | null;
    inclusionClassification?: string | null;
    disabilityEligibilitySummary?: string | null;
  };
  organizationExists: boolean;
  websiteUrl?: string | null;
  hasPublicContact?: boolean;
  sources: GuardSource[];
  verificationRecords: GuardVerification[];
  /**
   * Creation time of the most recent "moved to NEEDS_REVIEW" transition, when
   * the caller knows one exists. When set, only verification records created
   * strictly afterwards count as current.
   */
  latestNeedsReviewAt?: Date | null;
};

function hasText(value: string | null | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

/**
 * Entity-specific publication guard. The caller must separately enforce that
 * the current-to-target status transition itself is permitted; this function
 * validates everything required before a record may become PUBLISHED.
 *
 * Interpretation note: the baseline rule "at least one adequate source"
 * doubles as the supporting-source requirement for disability-inclusive
 * classifications; the additional classification-specific requirement is a
 * non-empty inclusion evidence summary.
 */
export function evaluatePublicationReadiness(input: PublicationGuardInput): PublicationReadinessResult {
  const problems: PublicationProblem[] = [];
  const { entityType, now, entity } = input;

  const headingLabel = entityType === "ORGANIZATION" ? "name" : "title";
  if (!hasText(entity.name ?? entity.title)) {
    problems.push({ field: headingLabel, message: `A ${headingLabel} is required before publication.` });
  }

  if (entityType === "ORGANIZATION") {
    if (!hasText(entity.description)) {
      problems.push({ field: "description", message: "A usable description is required before publication." });
    }
    const hasReachableContact =
      hasText(input.websiteUrl ?? undefined) || input.hasPublicContact === true;
    if (!hasReachableContact) {
      problems.push({
        field: "contacts",
        message:
          "Publication requires reachable contact information: either a public contact entry or an organization website.",
      });
    }
  } else {
    if (!hasText(entity.summary)) {
      problems.push({ field: "summary", message: "A short summary is required before publication." });
    }
    if (!hasText(entity.description)) {
      problems.push({ field: "description", message: "A full description is required before publication." });
    }
    if (!input.organizationExists) {
      problems.push({ field: "organizationId", message: "The record must belong to an existing organization." });
    }
  }

  if (entityType === "SERVICE" && !hasText(entity.category)) {
    problems.push({ field: "category", message: "A service category is required before publication." });
  }

  if (entityType === "OPPORTUNITY") {
    if (isOpportunityExpired(entity.deadline ?? null, now)) {
      problems.push({
        field: "deadline",
        message: "The application deadline has already passed, so this opportunity cannot be published.",
      });
    }
    const classification = entity.inclusionClassification ?? "GENERAL_UNVERIFIED";
    if (classification === "PWD_RESERVED" || classification === "EXPLICITLY_INCLUSIVE") {
      if (!hasText(entity.disabilityEligibilitySummary)) {
        problems.push({
          field: "disabilityEligibilitySummary",
          message:
            "Disability-inclusive classifications require a non-empty inclusion evidence summary describing how the inclusion status is supported.",
        });
      }
    }
  }

  if (input.sources.length < 1) {
    problems.push({ field: "sources", message: "At least one source reference is required for publication." });
  }

  if (input.verificationRecords.length === 0) {
    problems.push({
      field: "verification",
      message: "A successful verification record with verifier, verification date, and next review date is required.",
    });
    return { ok: false, problems };
  }

  // The most recent review governs currency: after any demotion to
  // NEEDS_REVIEW, a NEW verification record must be created before the record
  // may be published again; an older VERIFIED row alone is not sufficient.
  // Selection uses the centralized deterministic ordering shared with the
  // public visibility policy.
  const latestVerification = latestVerificationRecord(input.verificationRecords);
  if (!latestVerification) {
    // Unreachable: the empty-verification case returned above; kept for type
    // safety with the shared ordering helper's null-returning contract.
    problems.push({
      field: "verification",
      message: "A successful verification record is required before publication.",
    });
    return { ok: false, problems };
  }

  const latestVerificationCreatedAt = latestVerification?.createdAt ?? latestVerification?.verifiedAt ?? null;
  if (
    input.latestNeedsReviewAt &&
    latestVerificationCreatedAt &&
    latestVerificationCreatedAt.getTime() <= input.latestNeedsReviewAt.getTime()
  ) {
    problems.push({
      field: "verification",
      message:
        "A new successful verification review is required because the published content was materially changed.",
    });
    return { ok: false, problems };
  }

  if (
    latestVerification.status !== "VERIFIED" ||
    !latestVerification.verifiedById ||
    !latestVerification.verifiedAt ||
    !latestVerification.nextReviewAt
  ) {
    problems.push({
      field: "verification",
      message:
        latestVerification.status === "VERIFIED"
          ? "The most recent verification record is incomplete; record a new successful verification."
          : "A new successful verification review is required before publication.",
    });
    return { ok: false, problems };
  }

  const evidenceResult = createVerifiedPublicationEvidenceSchema(() => now).safeParse({
    sources: input.sources,
    verification: {
      status: "VERIFIED",
      verifiedById: latestVerification.verifiedById,
      verifiedAt: latestVerification.verifiedAt,
      nextReviewAt: latestVerification.nextReviewAt,
    },
  });

  if (!evidenceResult.success) {
    for (const issue of evidenceResult.error.issues) {
      problems.push({
        field: issue.path.join(".") || "evidence",
        message: issue.message,
      });
    }
  }

  return { ok: problems.length === 0, problems };
}
