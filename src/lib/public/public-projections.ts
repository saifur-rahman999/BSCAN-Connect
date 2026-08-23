import type {
  DeliveryMode,
  InclusionClassification,
  OpportunityType,
} from "@/generated/prisma/client";

/**
 * Explicit allowlisted DTO projections for public pages. Raw Prisma records
 * are never passed to pages or Client Components. Internal verification notes,
 * verifier identities, and non-public contacts have no representation here by
 * construction.
 */

/** Hard upper bound for any single public entity query result. */
export const PUBLIC_RESULT_LIMIT = 50;

export type PublicSourceSummaryDTO = {
  url: string;
  title: string;
  accessedAt: string;
};

/** Only ever produced for a currently VERIFIED record; no notes, no verifier. */
export type PublicVerificationSummaryDTO = {
  verifiedAt: string;
  nextReviewAt: string;
};

export type PublicOrganizationListItemDTO = {
  id: string;
  name: string;
  slug: string;
  organizationType: string | null;
  district: string | null;
  descriptionPreview: string;
};

export type PublicOrganizationDetailDTO = {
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
  contacts: PublicContactDTO[];
  sources: PublicSourceSummaryDTO[];
  verification: PublicVerificationSummaryDTO | null;
};

export type PublicContactDTO = {
  name: string;
  roleTitle: string | null;
  email: string | null;
  phone: string | null;
};

export type PublicServiceListItemDTO = {
  id: string;
  title: string;
  slug: string;
  category: string;
  deliveryMode: DeliveryMode;
  district: string | null;
  organizationName: string;
  summaryPreview: string;
};

export type PublicServiceDetailDTO = {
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
  organizationSlug: string;
  sources: PublicSourceSummaryDTO[];
  verification: PublicVerificationSummaryDTO | null;
};

export type PublicOpportunityListItemDTO = {
  id: string;
  title: string;
  slug: string;
  type: OpportunityType;
  inclusionClassification: InclusionClassification;
  deliveryMode: DeliveryMode;
  district: string | null;
  organizationName: string;
  deadlineDate: string | null;
  isClosed: boolean;
  summaryPreview: string;
};

export type PublicOpportunityDetailDTO = {
  id: string;
  title: string;
  slug: string;
  type: OpportunityType;
  summary: string;
  description: string;
  applicationUrl: string | null;
  activeFromDate: string | null;
  deadlineDate: string | null;
  isClosed: boolean;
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
  organizationSlug: string;
  sources: PublicSourceSummaryDTO[];
  verification: PublicVerificationSummaryDTO | null;
};

export type PublicChildRecordRefDTO = {
  id: string;
  slug: string;
  title: string;
  kindLabel: string;
};

const PREVIEW_LENGTH = 240;

export function truncateForPreview(text: string): string {
  const trimmed = text.trim();
  if (trimmed.length <= PREVIEW_LENGTH) {
    return trimmed;
  }
  return `${trimmed.slice(0, PREVIEW_LENGTH - 1).trimEnd()}…`;
}
