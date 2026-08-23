import "server-only";

import { Prisma } from "@/generated/prisma/client";
import type { ContentStatus } from "@/generated/prisma/client";
import { canTransition, contentTransitions } from "@/lib/workflows/status-transitions";
import { ConcurrencyError, WorkflowValidationError } from "@/lib/admin/concurrency";
import type { AdminEntityType } from "@/lib/admin/material-fields";

export type TransactionClient = Prisma.TransactionClient;

export class ContentNotFoundError extends Error {
  constructor(message = "The requested record does not exist.") {
    super(message);
    this.name = "ContentNotFoundError";
  }
}

export function assertContentTransition(current: ContentStatus, target: ContentStatus): void {
  if (!canTransition(contentTransitions, current, target)) {
    const allowed = contentTransitions[current];
    throw new WorkflowValidationError(
      `Changing status from ${current} to ${target} is not permitted. Allowed next statuses: ${
        allowed.length > 0 ? allowed.join(", ") : "none"
      }.`,
    );
  }
}

export function writeAuditLog(
  tx: TransactionClient,
  entry: {
    actorId: string;
    action: "CREATE" | "UPDATE" | "STATUS_CHANGE" | "VERIFY" | "PUBLISH" | "ARCHIVE";
    entityType: string;
    entityId: string;
    summary: string;
  },
) {
  return tx.auditLog.create({
    data: {
      actorId: entry.actorId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      summary: entry.summary,
    },
  });
}

/**
 * Applies a validated content-status transition through an atomic predicate
 * that also carries the optimistic-concurrency expectation. The first
 * publication instant is preserved for later history; it is never cleared.
 */
export async function applyStatusChange(options: {
  tx: TransactionClient;
  entityType: AdminEntityType;
  entityId: string;
  from: ContentStatus;
  to: ContentStatus;
  actorId: string;
  now: Date;
  expectedUpdatedAt: Date;
}): Promise<{ id: string; status: ContentStatus; publishedAt: Date | null }> {
  const { tx, entityType, entityId, from, to, actorId, now, expectedUpdatedAt } = options;

  switch (entityType) {
    case "ORGANIZATION": {
      const current = await tx.organization.findUnique({
        where: { id: entityId },
        select: { id: true, status: true, publishedAt: true },
      });
      if (!current || current.status !== from) {
        throw new ConcurrencyError();
      }
      const { count } = await tx.organization.updateMany({
        where: { id: entityId, status: from, updatedAt: expectedUpdatedAt },
        data: {
          status: to,
          publishedAt: to === "PUBLISHED" && current.publishedAt === null ? now : undefined,
          updatedAt: now,
          updatedById: actorId,
        },
      });
      if (count !== 1) {
        throw new ConcurrencyError();
      }
      return tx.organization.findUniqueOrThrow({
        where: { id: entityId },
        select: { id: true, status: true, publishedAt: true },
      });
    }
    case "SERVICE": {
      const current = await tx.service.findUnique({
        where: { id: entityId },
        select: { id: true, status: true, publishedAt: true },
      });
      if (!current || current.status !== from) {
        throw new ConcurrencyError();
      }
      const { count } = await tx.service.updateMany({
        where: { id: entityId, status: from, updatedAt: expectedUpdatedAt },
        data: {
          status: to,
          publishedAt: to === "PUBLISHED" && current.publishedAt === null ? now : undefined,
          updatedAt: now,
          updatedById: actorId,
        },
      });
      if (count !== 1) {
        throw new ConcurrencyError();
      }
      return tx.service.findUniqueOrThrow({
        where: { id: entityId },
        select: { id: true, status: true, publishedAt: true },
      });
    }
    case "OPPORTUNITY": {
      const current = await tx.opportunity.findUnique({
        where: { id: entityId },
        select: { id: true, status: true, publishedAt: true },
      });
      if (!current || current.status !== from) {
        throw new ConcurrencyError();
      }
      const { count } = await tx.opportunity.updateMany({
        where: { id: entityId, status: from, updatedAt: expectedUpdatedAt },
        data: {
          status: to,
          publishedAt: to === "PUBLISHED" && current.publishedAt === null ? now : undefined,
          updatedAt: now,
          updatedById: actorId,
        },
      });
      if (count !== 1) {
        throw new ConcurrencyError();
      }
      return tx.opportunity.findUniqueOrThrow({
        where: { id: entityId },
        select: { id: true, status: true, publishedAt: true },
      });
    }
  }
}

export function auditActionForTransition(to: ContentStatus) {
  switch (to) {
    case "PUBLISHED":
      return "PUBLISH" as const;
    case "ARCHIVED":
      return "ARCHIVE" as const;
    default:
      return "STATUS_CHANGE" as const;
  }
}

/**
 * Evidence policy shared by all three content entities:
 * - archived records freeze their evidence;
 * - a record that has never been published may add, edit, and remove sources;
 * - once a record has been published (even if later demoted or archived),
 *   previously supporting evidence must be preserved; new sources may still
 *   be appended while the record is not archived.
 */
export function sourceMutationPolicy(record: { status: ContentStatus; publishedAt: Date | null }) {
  const archived = record.status === "ARCHIVED";
  return {
    mayAdd: !archived,
    mayRemoveOrEdit: !archived && record.publishedAt === null,
  };
}

export function assertEvidenceMutationAllowed(record: { status: ContentStatus; publishedAt: Date | null }) {
  if (record.status === "ARCHIVED") {
    throw new WorkflowValidationError("Evidence cannot be changed while the record is archived.");
  }
}

/**
 * Returns the creation time of the most recent PUBLISHED -> NEEDS_REVIEW
 * transition recorded for this entity, or null when the record was never
 * demoted after a material edit.
 */
export async function findLatestNeedsReviewTimestamp(
  tx: TransactionClient,
  entityType: AdminEntityType,
  entityId: string,
): Promise<Date | null> {
  const entry = await tx.auditLog.findFirst({
    where: {
      entityType,
      entityId,
      action: "STATUS_CHANGE",
      summary: { contains: "PUBLISHED -> NEEDS_REVIEW" },
    },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  return entry?.createdAt ?? null;
}
