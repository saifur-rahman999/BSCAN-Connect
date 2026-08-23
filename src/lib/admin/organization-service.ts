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
import type {
  OrganizationCreateInput,
  OrganizationUpdateInput,
} from "@/lib/admin/admin-schemas";
import { organizationCreateSchema, organizationUpdateSchema, sourceCreateSchema, verificationCreateSchema } from "@/lib/admin/admin-schemas";
import type {
  OrganizationDetailDTO,
  OrganizationListItemDTO,
  OrganizationFormValues,
} from "@/lib/admin/admin-projections";

const ENTITY_TYPE: AdminEntityType = "ORGANIZATION";

export { sourceMutationPolicy };

type ContactInputShape = { name: string; roleTitle: string | null; email: string | null; phone: string | null; isPublic: boolean };

function contactKey(contact: ContactInputShape): string {
  return [
    contact.name.trim().toLowerCase(),
    (contact.roleTitle ?? "").trim().toLowerCase(),
    (contact.email ?? "").trim().toLowerCase(),
    (contact.phone ?? "").trim(),
    contact.isPublic,
  ].join("\u0000");
}

function contactsChanged(current: ContactInputShape[], submitted: ContactInputShape[]) {
  const normalizeSet = (list: string[]) => list.sort().join("\u0001");
  return normalizeSet(current.map(contactKey)) !== normalizeSet(submitted.map(contactKey));
}

function organizationDataFromInput(actorId: string, input: OrganizationCreateInput | OrganizationUpdateInput) {
  return {
    name: input.name,
    description: input.description,
    websiteUrl: input.websiteUrl,
    organizationType: input.organizationType,
    serviceAreaSummary: input.serviceAreaSummary,
    accessibilitySummary: input.accessibilitySummary,
    division: input.division,
    district: input.district,
    upazila: input.upazila,
    updatedById: actorId,
  };
}

export async function listOrganizations(filters: { status?: ContentStatus; query?: string } = {}) {
  await requireRole("BSCAN_ADMIN");

  const organizations = await db.organization.findMany({
    where: {
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.query
        ? {
            OR: [
              { name: { contains: filters.query } },
              { district: { contains: filters.query } },
              { organizationType: { contains: filters.query } },
            ],
          }
        : {}),
    },
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
      organizationType: true,
      district: true,
      createdAt: true,
      updatedAt: true,
    },
    orderBy: { name: "asc" },
  });

  return organizations.map<OrganizationListItemDTO>((organization) => ({
    id: organization.id,
    name: organization.name,
    slug: organization.slug,
    status: organization.status,
    organizationType: organization.organizationType,
    district: organization.district,
    createdAt: organization.createdAt.toISOString(),
    updatedAt: organization.updatedAt.toISOString(),
  }));
}

async function loadOrganizationForActor(id: string) {
  await requireRole("BSCAN_ADMIN");
  const organization = await db.organization.findUnique({
    where: { id },
    include: {
      contacts: { orderBy: { createdAt: "asc" } },
      sources: { orderBy: { createdAt: "desc" } },
      verificationRecords: {
        orderBy: { createdAt: "desc" },
        include: { verifiedBy: { select: { displayName: true } } },
      },
      _count: { select: { services: true, opportunities: true } },
    },
  });
  if (!organization) {
    throw new ContentNotFoundError();
  }
  return organization;
}

export async function getOrganizationDetail(id: string): Promise<OrganizationDetailDTO> {
  const organization = await loadOrganizationForActor(id);
  const auditEntries = await db.auditLog.findMany({
    where: { entityType: ENTITY_TYPE, entityId: id },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { actor: { select: { displayName: true } } },
  });

  return {
    id: organization.id,
    name: organization.name,
    slug: organization.slug,
    description: organization.description,
    websiteUrl: organization.websiteUrl,
    organizationType: organization.organizationType,
    serviceAreaSummary: organization.serviceAreaSummary,
    accessibilitySummary: organization.accessibilitySummary,
    division: organization.division,
    district: organization.district,
    upazila: organization.upazila,
    status: organization.status,
    publishedAt: organization.publishedAt?.toISOString() ?? null,
    updatedAt: organization.updatedAt.toISOString(),
    createdAt: organization.createdAt.toISOString(),
    contacts: organization.contacts.map((contact) => ({
      name: contact.name,
      roleTitle: contact.roleTitle ?? "",
      email: contact.email ?? "",
      phone: contact.phone ?? "",
      isPublic: contact.isPublic,
    })),
    sources: [...organization.sources].map((source) => ({
      id: source.id,
      url: source.url,
      title: source.title,
      accessedAt: source.accessedAt.toISOString(),
      sourceDate: source.sourceDate ? source.sourceDate.toISOString() : null,
    })),
    verificationRecords: organization.verificationRecords.map((record) => ({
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
    servicesCount: organization._count.services,
    opportunitiesCount: organization._count.opportunities,
  };
}

export async function getOrganizationFormValues(id: string): Promise<OrganizationFormValues> {
  const organization = await loadOrganizationForActor(id);

  return {
    name: organization.name,
    description: organization.description,
    websiteUrl: organization.websiteUrl ?? "",
    organizationType: organization.organizationType ?? "",
    serviceAreaSummary: organization.serviceAreaSummary ?? "",
    accessibilitySummary: organization.accessibilitySummary ?? "",
    division: organization.division ?? "",
    district: organization.district ?? "",
    upazila: organization.upazila ?? "",
    contacts: organization.contacts.map((contact) => ({
      name: contact.name,
      roleTitle: contact.roleTitle ?? "",
      email: contact.email ?? "",
      phone: contact.phone ?? "",
      isPublic: contact.isPublic,
    })),
    updatedAt: organization.updatedAt.toISOString(),
  };
}

export async function listOrganizationOptions() {
  await requireRole("BSCAN_ADMIN");
  const organizations = await db.organization.findMany({
    select: { id: true, name: true, status: true },
    orderBy: { name: "asc" },
  });
  return organizations;
}

export async function createOrganization(input: unknown) {
  const user = await requireRole("BSCAN_ADMIN");
  const parsedInput = organizationCreateSchema.parse(input);
  const now = new Date();

  return await db.$transaction(async (tx) => {
    const slug = await generateUniqueSlug(parsedInput.name, async (candidate) => {
      const existing = await tx.organization.findUnique({ where: { slug: candidate }, select: { id: true } });
      return existing !== null;
    });

    const organization = await tx.organization.create({
      data: {
        ...organizationDataFromInput(user.id, parsedInput),
        name: parsedInput.name,
        slug,
        createdById: user.id,
        updatedAt: now,
        contacts: {
          create: parsedInput.contacts.map((contact) => ({
            name: contact.name,
            roleTitle: contact.roleTitle,
            email: contact.email,
            phone: contact.phone,
            isPublic: contact.isPublic,
          })),
        },
      },
      select: { id: true, slug: true },
    });

    await writeAuditLog(tx, {
      actorId: user.id,
      action: "CREATE",
      entityType: ENTITY_TYPE,
      entityId: organization.id,
      summary: `${ENTITY_TYPE} created`,
    });

    return organization;
  });
}

export async function updateOrganization(id: string, input: unknown) {
  const user = await requireRole("BSCAN_ADMIN");
  const parsedInput = organizationUpdateSchema.parse(input);
  const expectedUpdatedAt = parseConcurrencyToken(parsedInput.updatedAt);
  const now = new Date();

  return await db.$transaction(async (tx) => {
    const current = await tx.organization.findUnique({
      where: { id },
      include: { contacts: true },
    });
    if (!current) {
      throw new ContentNotFoundError();
    }

    const submittedContacts = parsedInput.contacts;
    const materialFieldChanges = computeMaterialChanges(ENTITY_TYPE, { ...current }, { ...parsedInput });
    const didContactsChange = contactsChanged(current.contacts, submittedContacts);
    const materialChanges = didContactsChange
      ? [...materialFieldChanges, "contacts"].sort()
      : materialFieldChanges;
    const wasPublished = current.status === "PUBLISHED";
    const requiresReviewAfterEdit = wasPublished && materialChanges.length > 0;

    const { count } = await tx.organization.updateMany({
      where: { id, updatedAt: expectedUpdatedAt },
      data: {
        ...organizationDataFromInput(user.id, parsedInput),
        name: parsedInput.name,
        updatedAt: now,
      },
    });
    if (count !== 1) {
      throw new ConcurrencyError();
    }

    await tx.organizationContact.deleteMany({ where: { organizationId: id } });
    if (submittedContacts.length > 0) {
      await tx.organizationContact.createMany({
        data: submittedContacts.map((contact) => ({
          organizationId: id,
          name: contact.name,
          roleTitle: contact.roleTitle,
          email: contact.email,
          phone: contact.phone,
          isPublic: contact.isPublic,
        })),
      });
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

export async function changeOrganizationStatus(
  id: string,
  targetStatus: ContentStatus,
  input: { updatedAt?: unknown },
) {
  const user = await requireRole("BSCAN_ADMIN");
  const expectedUpdatedAt = parseConcurrencyToken(input.updatedAt);
  const now = new Date();

  return await db.$transaction(async (tx) => {
    const current = await tx.organization.findUnique({ where: { id } });
    if (!current) {
      throw new ContentNotFoundError();
    }

    assertContentTransition(current.status, targetStatus);

    if (targetStatus === "PUBLISHED") {
      await assertOrganizationPublishable(tx, id, now);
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

async function assertOrganizationPublishable(tx: TransactionClient, id: string, now: Date) {
  const organization = await tx.organization.findUniqueOrThrow({
    where: { id },
    include: { contacts: true, sources: true, verificationRecords: true },
  });

  const readiness = evaluatePublicationReadiness({
    entityType: ENTITY_TYPE,
    now,
    entity: {
      name: organization.name,
      description: organization.description,
    },
    organizationExists: true,
    websiteUrl: organization.websiteUrl,
    hasPublicContact: organization.contacts.some((contact) => contact.isPublic && (contact.email || contact.phone)),
    sources: organization.sources.map((source) => ({
      url: source.url,
      title: source.title,
      accessedAt: source.accessedAt,
    })),
    verificationRecords: organization.verificationRecords,
    latestNeedsReviewAt: await findLatestNeedsReviewTimestamp(tx, ENTITY_TYPE, id),
  });

  if (!readiness.ok) {
    throw new PublicationBlockedError(readiness.problems);
  }
}

// ---------------------------------------------------------------------------
// Source evidence management
// ---------------------------------------------------------------------------

async function loadOrganizationForSourceOperation(tx: TransactionClient, id: string) {
  const organization = await tx.organization.findUnique({
    where: { id },
    select: { id: true, status: true, publishedAt: true },
  });
  if (!organization) {
    throw new ContentNotFoundError();
  }
  return organization;
}

export async function addOrganizationSource(id: string, input: unknown) {
  const user = await requireRole("BSCAN_ADMIN");
  const parsedInput = sourceCreateSchema.parse(input);
  const now = new Date();

  return await db.$transaction(async (tx) => {
    const organization = await loadOrganizationForSourceOperation(tx, id);
    assertEvidenceMutationAllowed(organization);

    const source = await tx.sourceReference.create({
      data: {
        organizationId: id,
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

export async function updateOrganizationSource(id: string, sourceId: string, input: unknown) {
  const user = await requireRole("BSCAN_ADMIN");
  const parsedInput = sourceCreateSchema.parse(input);
  const now = new Date();

  return await db.$transaction(async (tx) => {
    const organization = await loadOrganizationForSourceOperation(tx, id);
    assertEvidenceMutationAllowed(organization);
    const policy = sourceMutationPolicy(organization);
    if (!policy.mayRemoveOrEdit) {
      throw new WorkflowValidationError(
        "Source evidence that supported publication must not be edited. Add a new source reference instead.",
      );
    }

    const existing = await tx.sourceReference.findFirst({
      where: { id: sourceId, organizationId: id },
      select: { id: true },
    });
    if (!existing) {
      throw new ContentNotFoundError("The requested source reference does not exist.");
    }

    await tx.sourceReference.update({
      where: { id: sourceId },
      data: {
        url: parsedInput.url,
        title: parsedInput.title,
        accessedAt: parsedInput.accessedAt,
        sourceDate: parsedInput.sourceDate ?? null,
        updatedAt: now,
      },
    });

    await writeAuditLog(tx, {
      actorId: user.id,
      action: "UPDATE",
      entityType: ENTITY_TYPE,
      entityId: id,
      summary: `${ENTITY_TYPE} source updated`,
    });

    return { id: sourceId };
  });
}

export async function removeOrganizationSource(id: string, sourceId: string) {
  const user = await requireRole("BSCAN_ADMIN");

  return await db.$transaction(async (tx) => {
    const organization = await loadOrganizationForSourceOperation(tx, id);
    assertEvidenceMutationAllowed(organization);
    const policy = sourceMutationPolicy(organization);
    if (!policy.mayRemoveOrEdit) {
      throw new WorkflowValidationError(
        "Source evidence that supported publication must be preserved. Archive the record through the review workflow instead.",
      );
    }

    const existing = await tx.sourceReference.findFirst({
      where: { id: sourceId, organizationId: id },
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

export async function addOrganizationVerification(id: string, input: unknown) {
  const user = await requireRole("BSCAN_ADMIN");
  const parsedInput = verificationCreateSchema.parse(input);
  const now = new Date();

  return await db.$transaction(async (tx) => {
    const organization = await loadOrganizationForSourceOperation(tx, id);
    if (organization.status === "ARCHIVED") {
      throw new WorkflowValidationError("Verification records cannot be added while the record is archived.");
    }

    const record = await tx.verificationRecord.create({
      data: {
        organizationId: id,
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
