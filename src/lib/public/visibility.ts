import { latestVerificationRecord } from "@/lib/admin/verification-ordering";

/**
 * Centralized public visibility policy (Demo Phase 2).
 *
 * Database status `PUBLISHED` alone is NOT sufficient for public visibility.
 * A record is publicly visible only when ALL of the following hold:
 *
 * 1. Its stored content status is `PUBLISHED`.
 * 2. Its most recent verification — selected with the same deterministic
 *    ordering used by the administrator publication guard — has status
 *    `VERIFIED`.
 * 3. That verification's `nextReviewAt` is in the future at request time
 *    (an injectable clock keeps this deterministic in tests).
 * 4. For services and opportunities: the parent organization is itself
 *    publicly visible under the same rules.
 *
 * Expired verification does not mutate the stored status; the record simply
 * stops being publicly exposed until an administrator completes a new review.
 */
export type VisibilityVerification = {
  id?: string;
  status?: string;
  createdAt?: Date | null;
  verifiedAt?: Date | null;
  nextReviewAt: Date | null;
};

export type VisibilityEntity = {
  status: string;
  verificationRecords: readonly VisibilityVerification[];
};

export type VisibilityChildEntity = VisibilityEntity & {
  organization?: VisibilityEntity | null;
};

function isVisibleEntity(entity: VisibilityEntity, now: Date): boolean {
  if (entity.status !== "PUBLISHED") {
    return false;
  }

  const latest = latestVerificationRecord(entity.verificationRecords);
  if (!latest || latest.status !== "VERIFIED") {
    return false;
  }

  if (!latest.nextReviewAt || latest.nextReviewAt.getTime() <= now.getTime()) {
    return false;
  }

  return true;
}

/** Whether an organization is currently publicly visible. */
export function isOrganizationPubliclyVisible(
  organization: VisibilityEntity,
  now: Date,
): boolean {
  return isVisibleEntity(organization, now);
}

/**
 * Whether a service or opportunity is currently publicly visible, including
 * the required current visibility of its parent organization.
 */
export function isContentRecordPubliclyVisible(
  entity: VisibilityChildEntity,
  now: Date,
): boolean {
  if (!isVisibleEntity(entity, now)) {
    return false;
  }
  if (!entity.organization) {
    return false;
  }
  return isVisibleEntity(entity.organization, now);
}
