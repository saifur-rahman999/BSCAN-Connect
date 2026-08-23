import "server-only";

import { Prisma } from "@/generated/prisma/client";
import type { SavedItemType } from "@/generated/prisma/client";

import { requireSavedItemsAccess } from "@/lib/saved/authorization";
import { db } from "@/lib/db";
import {
  isContentRecordPubliclyVisible,
  isOrganizationPubliclyVisible,
} from "@/lib/public/visibility";

/**
 * Private saved items — strictly a PwD-user feature for the semester demo.
 *
 * Authorization: every function requires an active authenticated user with
 * the exact role PWD_USER (which carries `saved:manage-own`). Other roles and
 * guests are rejected by the central authorization helpers before any query.
 * Every read/mutation predicates on the canonical server-side user id.
 *
 * Idempotency + auditing:
 * - first save creates one CREATE audit row;
 * - duplicate save returns success without a second audit row;
 * - removing an existing save creates one DELETE audit row;
 * - removing an absent save returns success without an audit row.
 * Only the expected Prisma unique-violation is swallowed; raw database errors
 * are never exposed.
 */

export class SavedTargetUnavailableError extends Error {
  constructor(
    message = "This record is not currently available to save.",
  ) {
    super(message);
    this.name = "SavedTargetUnavailableError";
  }
}

export class SavedItemValidationError extends Error {
  constructor(message = "The saved item request is invalid.") {
    super(message);
    this.name = "SavedItemValidationError";
  }
}

const verificationSelect = {
  id: true,
  status: true,
  createdAt: true,
  verifiedAt: true,
  nextReviewAt: true,
} as const;

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
  );
}

/** Exactly one target must be named; validated server-side. */
export function resolveTargetField(
  itemType: string,
): "organizationId" | "serviceId" | "opportunityId" {
  switch (itemType) {
    case "ORGANIZATION":
      return "organizationId";
    case "SERVICE":
      return "serviceId";
    case "OPPORTUNITY":
      return "opportunityId";
    default:
      throw new SavedItemValidationError();
  }
}

async function targetIsPubliclyVisible(
  itemType: SavedItemType,
  targetId: string,
  now: Date,
): Promise<boolean> {
  if (itemType === "ORGANIZATION") {
    const organization = await db.organization.findUnique({
      where: { id: targetId },
      select: { status: true, verificationRecords: { select: verificationSelect } },
    });
    return !!organization && isOrganizationPubliclyVisible(organization, now);
  }

  if (itemType === "SERVICE") {
    const service = await db.service.findUnique({
      where: { id: targetId },
      select: {
        status: true,
        verificationRecords: { select: verificationSelect },
        organization: {
          select: { id: true, status: true, verificationRecords: { select: verificationSelect } },
        },
      },
    });
    return !!service && isContentRecordPubliclyVisible(service, now);
  }

  const opportunity = await db.opportunity.findUnique({
    where: { id: targetId },
    select: {
      status: true,
      verificationRecords: { select: verificationSelect },
      organization: {
        select: { id: true, status: true, verificationRecords: { select: verificationSelect } },
      },
    },
  });
  return !!opportunity && isContentRecordPubliclyVisible(opportunity, now);
}

export async function saveRecord(
  input: {
    itemType: string;
    targetId: string;
  },
  returnTo = "/saved",
): Promise<void> {
  const user = await requireSavedItemsAccess(returnTo);
  const itemType = input.itemType as SavedItemType;
  const targetField = resolveTargetField(input.itemType);

  if (!input.targetId || typeof input.targetId !== "string") {
    throw new SavedItemValidationError();
  }

  const now = new Date();
  if (!(await targetIsPubliclyVisible(itemType, input.targetId, now))) {
    throw new SavedTargetUnavailableError();
  }

  try {
    await db.$transaction(async (tx) => {
      const created = await tx.savedItem.create({
        data: {
          userId: user.id,
          itemType,
          [targetField]: input.targetId,
        },
        select: { id: true },
      });
      // Sanitized summary: target type + target identifier only. The owner is
      // already implied by the audit actor; it is never duplicated here.
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "CREATE",
          entityType: "SAVED_ITEM",
          entityId: created.id,
          summary: `SAVED ${itemType} ${input.targetId}`,
        },
      });
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      // Duplicate save: success, no additional audit record.
      return;
    }
    throw error;
  }
}

export async function removeSavedRecord(
  input: {
    itemType: string;
    targetId: string;
  },
  returnTo = "/saved",
): Promise<void> {
  const user = await requireSavedItemsAccess(returnTo);
  const itemType = input.itemType as SavedItemType;
  const targetField = resolveTargetField(input.itemType);

  if (!input.targetId || typeof input.targetId !== "string") {
    throw new SavedItemValidationError();
  }

  await db.$transaction(async (tx) => {
    const deleted = await tx.savedItem.deleteMany({
      where: {
        userId: user.id,
        itemType,
        [targetField]: input.targetId,
      },
    });
    if (deleted.count === 0) {
      // Removal of an absent item: success, no audit record.
      return;
    }
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "DELETE",
        entityType: "SAVED_ITEM",
        entityId: input.targetId,
        summary: `UNSAVED ${itemType} ${input.targetId}`,
      },
    });
  });
}

/**
 * Saved-state lookup used by public detail pages. The CALLER must gate this on
 * an authenticated PWD_USER session (the function performs no authorization
 * itself so that it can never 403 a guest/officer viewing a public page).
 */
export async function isRecordSavedForUser(
  userId: string,
  itemType: string,
  targetId: string,
): Promise<boolean> {
  const targetField = resolveTargetField(itemType);
  const count = await db.savedItem.count({
    where: { userId, itemType: itemType as SavedItemType, [targetField]: targetId },
  });
  return count > 0;
}

export type SavedItemSummary = {
  savedItemId: string;
  itemType: SavedItemType;
  targetId: string | null;
  createdAt: string;
  available: boolean;
};

/**
 * Lists the user's saved items WITHOUT selecting titles or descriptions of the
 * targets. Unavailable records therefore cannot leak into page props at all;
 * the page fetches full public DTOs only for currently visible targets.
 */
export async function listSavedItemSummaries(): Promise<SavedItemSummary[]> {
  const user = await requireSavedItemsAccess("/saved");
  const items = await db.savedItem.findMany({
    where: { userId: user.id },
    select: {
      id: true,
      itemType: true,
      createdAt: true,
      organizationId: true,
      serviceId: true,
      opportunityId: true,
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });

  const now = new Date();
  const summaries: SavedItemSummary[] = [];
  for (const item of items) {
    let targetId: string | null = null;
    let available = false;

    if (item.itemType === "ORGANIZATION" && item.organizationId) {
      targetId = item.organizationId;
      available = await targetIsPubliclyVisible("ORGANIZATION", targetId, now);
    } else if (item.itemType === "SERVICE" && item.serviceId) {
      targetId = item.serviceId;
      available = await targetIsPubliclyVisible("SERVICE", targetId, now);
    } else if (item.itemType === "OPPORTUNITY" && item.opportunityId) {
      targetId = item.opportunityId;
      available = await targetIsPubliclyVisible("OPPORTUNITY", targetId, now);
    }

    summaries.push({
      savedItemId: item.id,
      itemType: item.itemType,
      targetId,
      createdAt: item.createdAt.toISOString(),
      available,
    });
  }
  return summaries;
}


