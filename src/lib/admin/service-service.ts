import "server-only";

import type { ContentStatus } from "@/generated/prisma/client";

import { requireRole } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { ConcurrencyError, parseConcurrencyToken } from "@/lib/admin/concurrency";
import { generateUniqueSlug } from "@/lib/admin/slug";
import {
  computeMaterialChanges,
  type AdminEntityType,
} from "@/lib/admin/material-fields";
import { evaluatePublicationReadiness, PublicationBlockedError } from "@/lib/admin/publication-guard";
import { assertContentTransition, ContentNotFoundError, applyStatusChange, auditActionForTransition, writeAuditLog, sourceMutationPolicy, assertEvidenceMutationAllowed, findLatestNeedsReviewTimestamp, type TransactionClient } from "@/lib/admin/content-workflow";
import { WorkflowValidationError } from "@/lib/admin/concurrency";
import { serviceCreateSchema, serviceUpdateSchema, sourceCreateSchema, verificationCreateSchema } from "@/lib/admin/admin-schemas";
import type {
  ServiceDetailDTO,
  ServiceListItemDTO,
  ServiceFormValues,
} from "@/lib/admin/admin-projections";

const ENTITY_TYPE: AdminEntityType = "SERVICE";

export { sourceMutationPolicy };

export async function listServices(filters: { status?: ContentStatus; query?: string; category?: string; organizationId?: string } = {}) {
  await requireRole("BSCAN_ADMIN");

  const services = await db.service.findMany({
    where: {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.category ? { category: filters.category } : {}),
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
      category: true,
      deliveryMode: true,
      district: true,
      updatedAt: true,
      organization: { select: { id: true, name: true } },
    },
    orderBy: { title: "asc" },
  });

  return services.map<ServiceListItemDTO>((service) => ({
    id: service.id,
    title: service.title,
    slug: service.slug,
    status: service.status,
    category: service.category,
    deliveryMode: service.deliveryMode,
    organizationId: service.organization.id,
    organizationName: service.organization.name,
    district: service.district,
    updatedAt: service.updatedAt.toISOString(),
  }));
}

async function loadServiceForActor(id: string) {
  await requireRole("BSCAN_ADMIN");
  const service = await db.service.findUnique({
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
  if (!service) {
    throw new ContentNotFoundError();
  }
  return service;
}

export async function getServiceDetail(id: string): Promise<ServiceDetailDTO> {
  const service = await loadServiceForActor(id);
  const auditEntries = await db.auditLog.findMany({
    where: { entityType: ENTITY_TYPE, entityId: id },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { actor: { select: { displayName: true } } },
  });

  return {
    id: service.id,
    title: service.title,
    slug: service.slug,
    summary: service.summary,
    description: service.description,
    category: service.category,
    deliveryMode: service.deliveryMode,
    accessibilitySummary: service.accessibilitySummary,
    eligibilitySummary: service.eligibilitySummary,
    contactInstructions: service.contactInstructions,
    division: service.division,
    district: service.district,
    upazila: service.upazila,
    organizationId: service.organization.id,
    organizationName: service.organization.name,
    status: service.status,
    publishedAt: service.publishedAt?.toISOString() ?? null,
    updatedAt: service.updatedAt.toISOString(),
    createdAt: service.createdAt.toISOString(),
    sources: service.sources.map((source) => ({
      id: source.id,
      url: source.url,
      title: source.title,
      accessedAt: source.accessedAt.toISOString(),
      sourceDate: source.sourceDate ? source.sourceDate.toISOString() : null,
    })),
    verificationRecords: service.verificationRecords.map((record) => ({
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

export async function getServiceFormValues(id: string): Promise<ServiceFormValues> {
  const service = await loadServiceForActor(id);

  return {
    organizationId: service.organizationId,
    title: service.title,
    summary: service.summary,
    description: service.description,
    category: service.category,
    deliveryMode: service.deliveryMode,
    accessibilitySummary: service.accessibilitySummary ?? "",
    eligibilitySummary: service.eligibilitySummary ?? "",
    contactInstructions: service.contactInstructions ?? "",
    division: service.division ?? "",
    district: service.district ?? "",
    upazila: service.upazila ?? "",
    updatedAt: service.updatedAt.toISOString(),
  };
}

export async function createService(input: unknown) {
  const user = await requireRole("BSCAN_ADMIN");
  const parsedInput = serviceCreateSchema.parse(input);

  return await db.$transaction(async (tx) => {
    const organization = await tx.organization.findUnique({
      where: { id: parsedInput.organizationId },
      select: { id: true },
    });
    if (!organization) {
      throw new ContentNotFoundError("The selected organization does not exist.");
    }

    const slug = await generateUniqueSlug(parsedInput.title, async (candidate) => {
      const existing = await tx.service.findUnique({ where: { slug: candidate }, select: { id: true } });
      return existing !== null;
    });

    const service = await tx.service.create({
      data: {
        organizationId: parsedInput.organizationId,
        title: parsedInput.title,
        slug,
        summary: parsedInput.summary,
        description: parsedInput.description,
        category: parsedInput.category,
        deliveryMode: parsedInput.deliveryMode,
        accessibilitySummary: parsedInput.accessibilitySummary,
        eligibilitySummary: parsedInput.eligibilitySummary,
        contactInstructions: parsedInput.contactInstructions,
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
      entityId: service.id,
      summary: `${ENTITY_TYPE} created`,
    });

    return service;
  });
}

export async function updateService(id: string, input: unknown) {
  const user = await requireRole("BSCAN_ADMIN");
  const parsedInput = serviceUpdateSchema.parse(input);
  const expectedUpdatedAt = parseConcurrencyToken(parsedInput.updatedAt);
  const now = new Date();

  return await db.$transaction(async (tx) => {
    const current = await tx.service.findUnique({ where: { id } });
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

    const { count } = await tx.service.updateMany({
      where: { id, updatedAt: expectedUpdatedAt },
      data: {
        organizationId: parsedInput.organizationId,
        title: parsedInput.title,
        summary: parsedInput.summary,
        description: parsedInput.description,
        category: parsedInput.category,
        deliveryMode: parsedInput.deliveryMode,
        accessibilitySummary: parsedInput.accessibilitySummary,
        eligibilitySummary: parsedInput.eligibilitySummary,
        contactInstructions: parsedInput.contactInstructions,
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

export async function changeServiceStatus(
  id: string,
  targetStatus: ContentStatus,
  input: { updatedAt?: unknown },
) {
  const user = await requireRole("BSCAN_ADMIN");
  const expectedUpdatedAt = parseConcurrencyToken(input.updatedAt);
  const now = new Date();

  return await db.$transaction(async (tx) => {
    const current = await tx.service.findUnique({ where: { id } });
    if (!current) {
      throw new ContentNotFoundError();
    }

    assertContentTransition(current.status, targetStatus);

    if (targetStatus === "PUBLISHED") {
      await assertServicePublishable(tx, id, now);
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

async function assertServicePublishable(tx: TransactionClient, id: string, now: Date) {
  const service = await tx.service.findUniqueOrThrow({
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
      title: service.title,
      summary: service.summary,
      description: service.description,
      category: service.category,
    },
    organizationExists: Boolean(service.organization),
    sources: service.sources.map((source) => ({
      url: source.url,
      title: source.title,
      accessedAt: source.accessedAt,
    })),
    verificationRecords: service.verificationRecords,
    latestNeedsReviewAt: await findLatestNeedsReviewTimestamp(tx, ENTITY_TYPE, id),
  });

  if (!readiness.ok) {
    throw new PublicationBlockedError(readiness.problems);
  }
}

// ---------------------------------------------------------------------------
// Source evidence and verification management
// ---------------------------------------------------------------------------

async function loadServiceForSourceOperation(tx: TransactionClient, id: string) {
  const service = await tx.service.findUnique({
    where: { id },
    select: { id: true, status: true, publishedAt: true },
  });
  if (!service) {
    throw new ContentNotFoundError();
  }
  return service;
}

export async function addServiceSource(id: string, input: unknown) {
  const user = await requireRole("BSCAN_ADMIN");
  const parsedInput = sourceCreateSchema.parse(input);
  const now = new Date();

  return await db.$transaction(async (tx) => {
    const service = await loadServiceForSourceOperation(tx, id);
    assertEvidenceMutationAllowed(service);

    const source = await tx.sourceReference.create({
      data: {
        serviceId: id,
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

export async function removeServiceSource(id: string, sourceId: string) {
  const user = await requireRole("BSCAN_ADMIN");

  return await db.$transaction(async (tx) => {
    const service = await loadServiceForSourceOperation(tx, id);
    assertEvidenceMutationAllowed(service);
    const policy = sourceMutationPolicy(service);
    if (!policy.mayRemoveOrEdit) {
      throw new WorkflowValidationError(
        "Source evidence that supported publication must be preserved. Archive the record through the review workflow instead.",
      );
    }

    const existing = await tx.sourceReference.findFirst({
      where: { id: sourceId, serviceId: id },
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

export async function addServiceVerification(id: string, input: unknown) {
  const user = await requireRole("BSCAN_ADMIN");
  const parsedInput = verificationCreateSchema.parse(input);
  const now = new Date();

  return await db.$transaction(async (tx) => {
    const service = await loadServiceForSourceOperation(tx, id);
    if (service.status === "ARCHIVED") {
      throw new WorkflowValidationError("Verification records cannot be added while the record is archived.");
    }

    const record = await tx.verificationRecord.create({
      data: {
        serviceId: id,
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
