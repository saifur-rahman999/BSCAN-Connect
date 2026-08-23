import type {
  AuditAction,
  ContentStatus,
  DeliveryMode,
  InclusionClassification,
  OpportunityType,
  SourceReference,
  VerificationRecord,
  VerificationStatus,
} from "@/generated/prisma/client";

/**
 * Explicit DTO projections for administrator pages. Complete Prisma records
 * are never passed into Client Components.
 */

export type ContentStatusValue = ContentStatus;

export type ContactDTO = {
  name: string;
  roleTitle: string | null;
  email: string | null;
  phone: string | null;
  isPublic: boolean;
};

export type SourceDTO = {
  id: string;
  url: string;
  title: string;
  accessedAt: string;
  sourceDate: string | null;
};

export type VerificationDTO = {
  id: string;
  status: VerificationStatus;
  verifiedAt: string | null;
  nextReviewAt: string | null;
  internalNotes: string | null;
  verifiedByDisplayName: string | null;
};

export type AuditEntryDTO = {
  id: string;
  action: AuditAction;
  summary: string;
  createdAt: string;
  actorDisplayName: string | null;
};

export type OrganizationListItemDTO = {
  id: string;
  name: string;
  slug: string;
  status: ContentStatus;
  organizationType: string | null;
  district: string | null;
  updatedAt: string;
  createdAt: string;
};

export type OrganizationDetailDTO = {
  id: string;
  name: string;
  slug: string;
  description: string;
  websiteUrl: string | null;
  organizationType: string | null;
  serviceAreaSummary: string | null;
  accessibilitySummary: string | null;
  division: string | null;
  district: string | null;
  upazila: string | null;
  status: ContentStatus;
  publishedAt: string | null;
  updatedAt: string;
  createdAt: string;
  contacts: ContactDTO[];
  sources: SourceDTO[];
  verificationRecords: VerificationDTO[];
  auditEntries: AuditEntryDTO[];
  servicesCount: number;
  opportunitiesCount: number;
};

export type OrganizationFormValues = {
  name: string;
  description: string;
  websiteUrl: string;
  organizationType: string;
  serviceAreaSummary: string;
  accessibilitySummary: string;
  division: string;
  district: string;
  upazila: string;
  contacts: {
    name: string;
    roleTitle: string;
    email: string;
    phone: string;
    isPublic: boolean;
  }[];
  updatedAt: string;
};

export type ServiceListItemDTO = {
  id: string;
  title: string;
  slug: string;
  status: ContentStatus;
  category: string;
  deliveryMode: DeliveryMode;
  organizationId: string;
  organizationName: string;
  district: string | null;
  updatedAt: string;
};

export type ServiceDetailDTO = {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  category: string;
  deliveryMode: DeliveryMode;
  accessibilitySummary: string | null;
  eligibilitySummary: string | null;
  contactInstructions: string | null;
  division: string | null;
  district: string | null;
  upazila: string | null;
  organizationId: string;
  organizationName: string;
  status: ContentStatus;
  publishedAt: string | null;
  updatedAt: string;
  createdAt: string;
  sources: SourceDTO[];
  verificationRecords: VerificationDTO[];
  auditEntries: AuditEntryDTO[];
};

export type ServiceFormValues = {
  organizationId: string;
  title: string;
  summary: string;
  description: string;
  category: string;
  deliveryMode: DeliveryMode | "";
  accessibilitySummary: string;
  eligibilitySummary: string;
  contactInstructions: string;
  division: string;
  district: string;
  upazila: string;
  updatedAt: string;
};

export type OpportunityListItemDTO = {
  id: string;
  title: string;
  slug: string;
  status: ContentStatus;
  type: OpportunityType;
  inclusionClassification: InclusionClassification;
  organizationId: string;
  organizationName: string;
  deadline: string | null;
  updatedAt: string;
};

export type OpportunityDetailDTO = {
  id: string;
  type: OpportunityType;
  title: string;
  slug: string;
  summary: string;
  description: string;
  applicationUrl: string | null;
  activeFromDeadlineDate: string | null;
  deadlineDate: string | null;
  deadlineInstant: string | null;
  deliveryMode: DeliveryMode;
  inclusionClassification: InclusionClassification;
  disabilityEligibilitySummary: string | null;
  eligibilitySummary: string | null;
  educationRequirement: string | null;
  minimumAge: number | null;
  maximumAge: number | null;
  employmentType: string | null;
  compensationSummary: string | null;
  division: string | null;
  district: string | null;
  upazila: string | null;
  organizationId: string;
  organizationName: string;
  status: ContentStatus;
  publishedAt: string | null;
  updatedAt: string;
  createdAt: string;
  sources: SourceDTO[];
  verificationRecords: VerificationDTO[];
  auditEntries: AuditEntryDTO[];
};

export type OpportunityFormValues = {
  organizationId: string;
  type: OpportunityType | "";
  title: string;
  summary: string;
  description: string;
  applicationUrl: string;
  activeFrom: string;
  deadline: string;
  deliveryMode: DeliveryMode | "";
  inclusionClassification: InclusionClassification;
  disabilityEligibilitySummary: string;
  eligibilitySummary: string;
  educationRequirement: string;
  minimumAge: string;
  maximumAge: string;
  employmentType: string;
  compensationSummary: string;
  division: string;
  district: string;
  upazila: string;
  updatedAt: string;
};

function toSourceDTO(source: SourceReference): SourceDTO {
  return {
    id: source.id,
    url: source.url,
    title: source.title,
    accessedAt: source.accessedAt.toISOString(),
    sourceDate: source.sourceDate ? source.sourceDate.toISOString() : null,
  };
}

/**
 * Administrator-facing verification projection. Unlike the public mapper this
 * may include internal notes because it is rendered only inside authorized
 * administration pages; public projections must use
 * `toPublicVerificationSummary` and never include `internalNotes`.
 */
function toVerificationAdminDTO(
  record: VerificationRecord & { verifiedBy?: { displayName: string } | null },
): VerificationDTO {
  return {
    id: record.id,
    status: record.status,
    verifiedAt: record.verifiedAt ? record.verifiedAt.toISOString() : null,
    nextReviewAt: record.nextReviewAt ? record.nextReviewAt.toISOString() : null,
    internalNotes: record.internalNotes,
    verifiedByDisplayName: record.verifiedBy?.displayName ?? null,
  };
}

/** Public-safe source/verification summary with no internal data. */
export function toPublicSourceSummary(sources: SourceReference[]) {
  return sources.map(({ url, title, accessedAt }) => ({ url, title, accessedAt }));
}

export { toSourceDTO, toVerificationAdminDTO };
