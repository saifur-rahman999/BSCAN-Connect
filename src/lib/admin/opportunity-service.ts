import "server-only";

import type { ContentStatus } from "@/generated/prisma/client";

import { requireRole } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { ConcurrencyError, parseConcurrencyToken, WorkflowValidationError } from "@/lib/admin/concurrency";
import { generateUniqueSlug } from "@/lib/admin/slug";
import {
  computeMaterialChanges,
  type AdminEntityType,
} from "@/lib/admin/material-fields";
import { evaluatePublicationReadiness, PublicationBlockedError } from "@/lib/admin/publication-guard";
import { assertContentTransition, ContentNotFoundError, applyStatusChange, auditActionForTransition, writeAuditLog, sourceMutationPolicy, assertEvidenceMutationAllowed, findLatestNeedsReviewTimestamp, type TransactionClient } from "@/lib/admin/content-workflow";
import { opportunityCreateSchema, opportunityUpdateSchema, sourceCreateSchema, verificationCreateSchema } from "@/lib/admin/admin-schemas";
import type {
  OpportunityDetailDTO,
  OpportunityListItemDTO,
  OpportunityFormValues,
} from "@/lib/admin/admin-projections";

const ENTITY_TYPE: AdminEntityType = "OPPORTUNITY";

export { sourceMutationPolicy };

export async function listOpportunities(filters: { status?: ContentStatus; query?: string; type?: string; organizationId?: string } = {}) {
  await requireRole("BSCAN_ADMIN");

  const opportunities = await db.opportunity.findMany({
    where: {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.type ? { type: filters.type as never } : {}),
      ...(filters.organizationId ? { organizationId: filters.organizationId } : {}),
      ...(filters.query
        ? {
            OR: [
              { title: { contains: filters.query } },
              { summary: { contains: filters.query } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      type: true,
      inclusionClassification: true,
      deadline: true,
      updatedAt: true,
      organization: { select: { id: true, name: true } },
    },
    orderBy: { title: "asc" },
  });

  return opportunities.map<OpportunityListItemDTO>((opportunity) => ({
    id: opportunity.id,
    title: opportunity.title,
    slug: opportunity.slug,
    status: opportunity.status,
    type: opportunity.type,
    inclusionClassification: opportunity.inclusionClassification,
    organizationId: opportunity.organization.id,
    organizationName: opportunity.organization.name,
    deadline: opportunity.deadline ? opportunity.deadline.toISOString() : null,
    updatedAt: opportunity.updatedAt.toISOString(),
  }));
}

async function loadOpportunityForActor(id: string) {
  await requireRole("BSCAN_ADMIN");
  const opportunity = await db.opportunity.findUnique({
    where: { id },
    include: {
      organization: { select: { id: true, name: true } },
      sources: { orderBy: { createdAt: "desc" } },
      verificationRecords: {
        orderBy: { createdAt: "desc" },
        include: { verifiedBy: { select: { displayName: true } } },
      },
    },
  });
  if (!opportunity) {
    throw new ContentNotFoundError();
  }
  return opportunity;
}

export async function getOpportunityDetail(id: string): Promise<OpportunityDetailDTO> {
  const opportunity = await loadOpportunityForActor(id);
  const auditEntries = await db.auditLog.findMany({
    where: { entityType: ENTITY_TYPE, entityId: id },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { actor: { select: { displayName: true } } },
  });

  return {
    id: opportunity.id,
    type: opportunity.type,
    title: opportunity.title,
    slug: opportunity.slug,
    summary: opportunity.summary,
    description: opportunity.description,
    applicationUrl: opportunity.applicationUrl,
    activeFromDeadlineDate: opportunity.activeFrom ? bangladeshDateOf(opportunity.activeFrom) : null,
    deadlineDate: opportunity.deadline ? bangladeshDateOf(opportunity.deadline) : null,
    deadlineInstant: opportunity.deadline ? opportunity.deadline.toISOString() : null,
    deliveryMode: opportunity.deliveryMode,
    inclusionClassification: opportunity.inclusionClassification,
    disabilityEligibilitySummary: opportunity.disabilityEligibilitySummary,
    eligibilitySummary: opportunity.eligibilitySummary,
    educationRequirement: opportunity.educationRequirement,
    minimumAge: opportunity.minimumAge,
    maximumAge: opportunity.maximumAge,
    employmentType: opportunity.employmentType,
    compensationSummary: opportunity.compensationSummary,
    division: opportunity.division,
    district: opportunity.district,
    upazila: opportunity.upazila,
    organizationId: opportunity.organization.id,
    organizationName: opportunity.organization.name,
    status: opportunity.status,
    publishedAt: opportunity.publishedAt?.toISOString() ?? null,
    updatedAt: opportunity.updatedAt.toISOString(),
    createdAt: opportunity.createdAt.toISOString(),
    sources: opportunity.sources.map((source) => ({
      id: source.id,
      url: source.url,
      title: source.title,
      accessedAt: source.accessedAt.toISOString(),
      sourceDate: source.sourceDate ? source.sourceDate.toISOString() : null,
    })),
    verificationRecords: opportunity.verificationRecords.map((record) => ({
      id: record.id,
      status: record.status,
      verifiedAt: record.verifiedAt?.toISOString() ?? null,
      nextReviewAt: record.nextReviewAt?.toISOString() ?? null,
      internalNotes: record.internalNotes,
      verifiedByDisplayName: record.verifiedBy?.displayName ?? null,
    })),
    auditEntries: auditEntries.map((entry) => ({
      id: entry.id,
      action: entry.action,
      summary: entry.summary,
      createdAt: entry.createdAt.toISOString(),
      actorDisplayName: entry.actor?.displayName ?? null,
    })),
  };
}

function bangladeshDateOf(instant: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

export async function getOpportunityFormValues(id: string): Promise<OpportunityFormValues> {
  const opportunity = await loadOpportunityForActor(id);

  return {
    organizationId: opportunity.organizationId,
    type: opportunity.type,
    title: opportunity.title,
    summary: opportunity.summary,
    description: opportunity.description,
    applicationUrl: opportunity.applicationUrl ?? "",
    activeFrom: opportunity.activeFrom ? bangladeshDateOf(opportunity.activeFrom) : "",
    deadline: opportunity.deadline ? deadlineInputValue(opportunity.deadline) : "",
    deliveryMode: opportunity.deliveryMode,
    inclusionClassification: opportunity.inclusionClassification,
    disabilityEligibilitySummary: opportunity.disabilityEligibilitySummary ?? "",
    eligibilitySummary: opportunity.eligibilitySummary ?? "",
    educationRequirement: opportunity.educationRequirement ?? "",
    minimumAge: opportunity.minimumAge === null ? "" : String(opportunity.minimumAge),
    maximumAge: opportunity.maximumAge === null ? "" : String(opportunity.maximumAge),
    employmentType: opportunity.employmentType ?? "",
    compensationSummary: opportunity.compensationSummary ?? "",
    division: opportunity.division ?? "",
    district: opportunity.district ?? "",
    upazila: opportunity.upazila ?? "",
    updatedAt: opportunity.updatedAt.toISOString(),
  };
}

/**
 * Recovers the calendar date an administrator selected for a stored deadline:
 * the stored instant is the last millisecond of that Bangladesh day.
 */
export function deadlineInputValue(storedInstant: Date): string {
  return bangladeshDateOf(new Date(storedInstant.getTime() - 1));
}

export async function createOpportunity(input: unknown) {
  const user = await requireRole("BSCAN_ADMIN");
  const parsedInput = opportunityCreateSchema.parse(input);

  return await db.$transaction(async (tx) => {
    const organization = await tx.organization.findUnique({
      where: { id: parsedInput.organizationId },
      select: { id: true },
    });
    if (!organization) {
      throw new ContentNotFoundError("The selected organization does not exist.");
    }

    const slug = await generateUniqueSlug(parsedInput.title, async (candidate) => {
      const existing = await tx.opportunity.findUnique({ where: { slug: candidate }, select: { id: true } });
      return existing !== null;
    });

    const opportunity = await tx.opportunity.create({
      data: {
        organizationId: parsedInput.organizationId,
        type: parsedInput.type,
        title: parsedInput.title,
        slug,
        summary: parsedInput.summary,
        description: parsedInput.description,
        applicationUrl: parsedInput.applicationUrl,
        activeFrom: parsedInput.activeFrom,
        deadline: parsedInput.deadline,
        deliveryMode: parsedInput.deliveryMode,
        inclusionClassification: parsedInput.inclusionClassification,
        disabilityEligibilitySummary: parsedInput.disabilityEligibilitySummary,
        eligibilitySummary: parsedInput.eligibilitySummary,
        educationRequirement: parsedInput.educationRequirement,
        minimumAge: parsedInput.minimumAge,
        maximumAge: parsedInput.maximumAge,
        employmentType: parsedInput.employmentType,
        compensationSummary: parsedInput.compensationSummary,
        division: parsedInput.division,
        district: parsedInput.district,
        upazila: parsedInput.upazila,
        createdById: user.id,
        updatedById: user.id,
      },
      select: { id: true, slug: true },
    });

    await writeAuditLog(tx, {
      actorId: user.id,
      action: "CREATE",
      entityType: ENTITY_TYPE,
      entityId: opportunity.id,
      summary: `${ENTITY_TYPE} created`,
    });

    return opportunity;
  });
}

export async function updateOpportunity(id: string, input: unknown) {
  const user = await requireRole("BSCAN_ADMIN");
  const parsedInput = opportunityUpdateSchema.parse(input);
  const expectedUpdatedAt = parseConcurrencyToken(parsedInput.updatedAt);
  const now = new Date();

  return await db.$transaction(async (tx) => {
    const current = await tx.opportunity.findUnique({ where: { id } });
    if (!current) {
      throw new ContentNotFoundError();
    }

    if (parsedInput.organizationId !== current.organizationId) {
      const organization = await tx.organization.findUnique({
        where: { id: parsedInput.organizationId },
        select: { id: true },
      });
      if (!organization) {
        throw new ContentNotFoundError("The selected organization does not exist.");
      }
    }

    const materialChanges = computeMaterialChanges(ENTITY_TYPE, { ...current }, { ...parsedInput });
    const wasPublished = current.status === "PUBLISHED";
    const requiresReviewAfterEdit = wasPublished && materialChanges.length > 0;

    const { count } = await tx.opportunity.updateMany({
      where: { id, updatedAt: expectedUpdatedAt },
      data: {
        organizationId: parsedInput.organizationId,
        type: parsedInput.type,
        title: parsedInput.title,
        summary: parsedInput.summary,
        description: parsedInput.description,
        applicationUrl: parsedInput.applicationUrl,
        activeFrom: parsedInput.activeFrom,
        deadline: parsedInput.deadline,
        deliveryMode: parsedInput.deliveryMode,
        inclusionClassification: parsedInput.inclusionClassification,
        disabilityEligibilitySummary: parsedInput.disabilityEligibilitySummary,
        eligibilitySummary: parsedInput.eligibilitySummary,
        educationRequirement: parsedInput.educationRequirement,
        minimumAge: parsedInput.minimumAge,
        maximumAge: parsedInput.maximumAge,
        employmentType: parsedInput.employmentType,
        compensationSummary: parsedInput.compensationSummary,
        division: parsedInput.division,
        district: parsedInput.district,
        upazila: parsedInput.upazila,
        updatedById: user.id,
        updatedAt: now,
      },
    });
    if (count !== 1) {
      throw new ConcurrencyError();
    }

    await writeAuditLog(tx, {
      actorId: user.id,
      action: "UPDATE",
      entityType: ENTITY_TYPE,
      entityId: id,
      summary:
        materialChanges.length > 0
          ? `${ENTITY_TYPE} updated; changed: ${materialChanges.join(", ")}`
          : `${ENTITY_TYPE} updated (non-material administrative edit)`,
    });

    let finalStatus: ContentStatus = current.status;
    if (requiresReviewAfterEdit) {
      const result = await applyStatusChange({
        tx,
        entityType: ENTITY_TYPE,
        entityId: id,
        from: "PUBLISHED",
        to: "NEEDS_REVIEW",
        actorId: user.id,
        now,
        expectedUpdatedAt: now,
      });
      finalStatus = result.status;
      await writeAuditLog(tx, {
        actorId: user.id,
        action: "STATUS_CHANGE",
        entityType: ENTITY_TYPE,
        entityId: id,
        summary: `${ENTITY_TYPE} PUBLISHED -> NEEDS_REVIEW (material edit)`,
      });
    }

    return { id, status: finalStatus, materialChanges };
  });
}

export async function changeOpportunityStatus(
  id: string,
  targetStatus: ContentStatus,
  input: { updatedAt?: unknown },
) {
  const user = await requireRole("BSCAN_ADMIN");
  const expectedUpdatedAt = parseConcurrencyToken(input.updatedAt);
  const now = new Date();

  return await db.$transaction(async (tx) => {
    const current = await tx.opportunity.findUnique({ where: { id } });
    if (!current) {
      throw new ContentNotFoundError();
    }

    assertContentTransition(current.status, targetStatus);

    if (targetStatus === "PUBLISHED") {
      await assertOpportunityPublishable(tx, id, now);
    }

    const result = await applyStatusChange({
      tx,
      entityType: ENTITY_TYPE,
      entityId: id,
      from: current.status,
      to: targetStatus,
      actorId: user.id,
      now,
      expectedUpdatedAt,
    });

    await writeAuditLog(tx, {
      actorId: user.id,
      action: auditActionForTransition(targetStatus),
      entityType: ENTITY_TYPE,
      entityId: id,
      summary: `${ENTITY_TYPE} ${current.status} -> ${targetStatus}`,
    });

    return { id, status: result.status };
  });
}

async function assertOpportunityPublishable(tx: TransactionClient, id: string, now: Date) {
  const opportunity = await tx.opportunity.findUniqueOrThrow({
    where: { id },
    include: {
      sources: true,
      verificationRecords: true,
      organization: { select: { id: true } },
    },
  });

  const readiness = evaluatePublicationReadiness({
    entityType: ENTITY_TYPE,
    now,
    entity: {
      title: opportunity.title,
      summary: opportunity.summary,
      description: opportunity.description,
      deadline: opportunity.deadline,
      inclusionClassification: opportunity.inclusionClassification,
      disabilityEligibilitySummary: opportunity.disabilityEligibilitySummary,
    },
    organizationExists: Boolean(opportunity.organization),
    sources: opportunity.sources.map((source) => ({
      url: source.url,
      title: source.title,
      accessedAt: source.accessedAt,
    })),
    verificationRecords: opportunity.verificationRecords,
    latestNeedsReviewAt: await findLatestNeedsReviewTimestamp(tx, ENTITY_TYPE, id),
  });

  if (!readiness.ok) {
    throw new PublicationBlockedError(readiness.problems);
  }
}

// ---------------------------------------------------------------------------
// Source evidence and verification management
// ---------------------------------------------------------------------------

async function loadOpportunityForSourceOperation(tx: TransactionClient, id: string) {
  const opportunity = await tx.opportunity.findUnique({
    where: { id },
    select: { id: true, status: true, publishedAt: true },
  });
  if (!opportunity) {
    throw new ContentNotFoundError();
  }
  return opportunity;
}

export async function addOpportunitySource(id: string, input: unknown) {
  const user = await requireRole("BSCAN_ADMIN");
  const parsedInput = sourceCreateSchema.parse(input);
  const now = new Date();

  return await db.$transaction(async (tx) => {
    const opportunity = await loadOpportunityForSourceOperation(tx, id);
    assertEvidenceMutationAllowed(opportunity);

    const source = await tx.sourceReference.create({
      data: {
        opportunityId: id,
        url: parsedInput.url,
        title: parsedInput.title,
        accessedAt: parsedInput.accessedAt,
        sourceDate: parsedInput.sourceDate ?? null,
        updatedAt: now,
      },
      select: { id: true },
    });

    await writeAuditLog(tx, {
      actorId: user.id,
      action: "UPDATE",
      entityType: ENTITY_TYPE,
      entityId: id,
      summary: `${ENTITY_TYPE} source added`,
    });

    return source;
  });
}

export async function removeOpportunitySource(id: string, sourceId: string) {
  const user = await requireRole("BSCAN_ADMIN");

  return await db.$transaction(async (tx) => {
    const opportunity = await loadOpportunityForSourceOperation(tx, id);
    assertEvidenceMutationAllowed(opportunity);
    const policy = sourceMutationPolicy(opportunity);
    if (!policy.mayRemoveOrEdit) {
      throw new WorkflowValidationError(
        "Source evidence that supported publication must be preserved. Archive the record through the review workflow instead.",
      );
    }

    const existing = await tx.sourceReference.findFirst({
      where: { id: sourceId, opportunityId: id },
      select: { id: true },
    });
    if (!existing) {
      throw new ContentNotFoundError("The requested source reference does not exist.");
    }

    await tx.sourceReference.delete({ where: { id: sourceId } });

    await writeAuditLog(tx, {
      actorId: user.id,
      action: "UPDATE",
      entityType: ENTITY_TYPE,
      entityId: id,
      summary: `${ENTITY_TYPE} source removed`,
    });

    return { removed: true };
  });
}

export async function addOpportunityVerification(id: string, input: unknown) {
  const user = await requireRole("BSCAN_ADMIN");
  const parsedInput = verificationCreateSchema.parse(input);
  const now = new Date();

  return await db.$transaction(async (tx) => {
    const opportunity = await loadOpportunityForSourceOperation(tx, id);
    if (opportunity.status === "ARCHIVED") {
      throw new WorkflowValidationError("Verification records cannot be added while the record is archived.");
    }

    const record = await tx.verificationRecord.create({
      data: {
        opportunityId: id,
        status: parsedInput.status,
        verifiedById: user.id,
        verifiedAt: parsedInput.verifiedAt,
        nextReviewAt: parsedInput.nextReviewAt,
        internalNotes: parsedInput.internalNotes,
        updatedAt: now,
      },
      select: { id: true },
    });

    await writeAuditLog(tx, {
      actorId: user.id,
      action: "VERIFY",
      entityType: ENTITY_TYPE,
      entityId: id,
      summary: `${ENTITY_TYPE} verification recorded: ${parsedInput.status}`,
    });

    return record;
  });
}
