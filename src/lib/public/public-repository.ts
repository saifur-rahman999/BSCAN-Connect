import "server-only";

import { db } from "@/lib/db";
import {
  formatBangladeshDate,
  isOpportunityExpired,
} from "@/lib/admin/deadline";
import {
  isContentRecordPubliclyVisible,
  isOrganizationPubliclyVisible,
} from "@/lib/public/visibility";
import {
  PUBLIC_RESULT_LIMIT,
  truncateForPreview,
  type PublicChildRecordRefDTO,
  type PublicContactDTO,
  type PublicOpportunityDetailDTO,
  type PublicOpportunityListItemDTO,
  type PublicOrganizationDetailDTO,
  type PublicOrganizationListItemDTO,
  type PublicServiceDetailDTO,
  type PublicServiceListItemDTO,
  type PublicSourceSummaryDTO,
  type PublicVerificationSummaryDTO,
} from "@/lib/public/public-projections";
import type {
  PublicSearchFilters,
  OpportunitySearchFilters,
  ServiceSearchFilters,
} from "@/lib/public/search-params";
import type {
  DeliveryMode,
  InclusionClassification,
  OpportunityType,
} from "@/generated/prisma/client";

/**
 * Public read layer. Every query in this module enforces the centralized
 * public visibility policy itself; callers never filter records on the UI's
 * behalf. Results are uncached so newly published or demoted records appear
 * immediately, and every returned list is hard-bounded.
 */

/** Internal bounded fetch pool before in-memory policy filtering. */
const VISIBILITY_POOL_LIMIT = 250;
/** Upper bound for derived filter vocabularies. */
const VOCABULARY_LIMIT = 100;

const verificationSelect = {
  id: true,
  status: true,
  createdAt: true,
  verifiedAt: true,
  nextReviewAt: true,
} as const;

type VerificationRow = {
  id: string;
  status: string;
  createdAt: Date;
  verifiedAt: Date | null;
  nextReviewAt: Date | null;
};

function compareText(a: string, b: string): number {
  return a.localeCompare(b);
}

function normalize(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

function matchesQuery(query: string, ...fields: readonly (string | null)[]): boolean {
  if (query === "") {
    return true;
  }
  return fields.some((field) => normalize(field).includes(query));
}

function matchesDistrict(filter: string, district: string | null): boolean {
  if (filter === "") {
    return true;
  }
  return normalize(district) === normalize(filter);
}

function toSourceSummaries(
  sources: readonly { url: string; title: string; accessedAt: Date }[],
): PublicSourceSummaryDTO[] {
  return [...sources]
    .sort((a, b) => compareText(a.title, b.title) || compareText(a.url, b.url))
    .map((source) => ({
      url: source.url,
      title: source.title,
      accessedAt: source.accessedAt.toISOString(),
    }));
}

/**
 * Public verification summary built ONLY from the latest VERIFIED record of a
 * currently visible entity. Never includes internal notes or verifier identity.
 */
function toVerificationSummary(verificationRecords: readonly VerificationRow[]): PublicVerificationSummaryDTO | null {
  const verified = verificationRecords
    .filter((record) => record.status === "VERIFIED" && record.nextReviewAt)
    .sort(
      (a, b) =>
        (b.createdAt ?? b.verifiedAt ?? new Date(0)).getTime() -
          (a.createdAt ?? a.verifiedAt ?? new Date(0)).getTime() ||
        (a.id < b.id ? 1 : a.id > b.id ? -1 : 0),
    )[0];
  if (!verified || !verified.nextReviewAt || !verified.verifiedAt) {
    return null;
  }
  return {
    verifiedAt: verified.verifiedAt.toISOString(),
    nextReviewAt: verified.nextReviewAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Organizations
// ---------------------------------------------------------------------------

export async function listPublicOrganizations(
  filters: PublicSearchFilters,
): Promise<PublicOrganizationListItemDTO[]> {
  const pool = await db.organization.findMany({
    where: { status: "PUBLISHED" },
    select: {
      id: true,
      status: true,
      name: true,
      slug: true,
      description: true,
      websiteUrl: true,
      organizationType: true,
      division: true,
      district: true,
      upazila: true,
      verificationRecords: { select: verificationSelect },
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: VISIBILITY_POOL_LIMIT,
  });

  const now = new Date();
  const query = normalize(filters.q);

  return pool
    .filter((organization) => isOrganizationPubliclyVisible(organization, now))
    .filter(
      (organization) =>
        matchesQuery(query, organization.name, organization.description) &&
        matchesDistrict(filters.district, organization.district),
    )
    .slice(0, PUBLIC_RESULT_LIMIT)
    .map((organization) => ({
      id: organization.id,
      name: organization.name,
      slug: organization.slug,
      organizationType: organization.organizationType,
      district: organization.district,
      descriptionPreview: truncateForPreview(organization.description),
    }));
}

type PublicRecordKey = { id: string } | { slug: string };

function whereFor(key: PublicRecordKey) {
  return "id" in key ? { id: key.id } : { slug: key.slug };
}

export async function getPublicOrganizationByKey(
  key: PublicRecordKey,
): Promise<PublicOrganizationDetailDTO | null> {
  const organization = await db.organization.findUnique({
    where: whereFor(key),
    select: {
      id: true,
      status: true,
      name: true,
      slug: true,
      description: true,
      websiteUrl: true,
      organizationType: true,
      serviceAreaSummary: true,
      accessibilitySummary: true,
      division: true,
      district: true,
      upazila: true,
      contacts: {
        select: { name: true, roleTitle: true, email: true, phone: true, isPublic: true },
      },
      sources: { select: { url: true, title: true, accessedAt: true } },
      verificationRecords: { select: verificationSelect },
    },
  });

  if (!organization || !isOrganizationPubliclyVisible(organization, new Date())) {
    return null;
  }

  // Only explicitly public contact rows may be projected; non-public rows are
  // dropped entirely (no name, role, email, phone, label, or ID).
  const publicContacts: PublicContactDTO[] = organization.contacts
    .filter((contact) => contact.isPublic)
    .sort((a, b) => compareText(a.name, b.name))
    .map(({ name, roleTitle, email, phone }) => ({ name, roleTitle, email, phone }));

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
    contacts: publicContacts,
    sources: toSourceSummaries(organization.sources),
    verification: toVerificationSummary(organization.verificationRecords),
  };
}

export async function listVisibleOrganizationRefs(
  organizationId: string,
): Promise<{
  services: PublicChildRecordRefDTO[];
  opportunities: PublicChildRecordRefDTO[];
}> {
  const [servicePool, opportunityPool] = await Promise.all([
    db.service.findMany({
      where: { organizationId, status: "PUBLISHED" },
      select: {
        id: true,
        slug: true,
        title: true,
        category: true,
        status: true,
        verificationRecords: { select: verificationSelect },
        organization: {
          select: { id: true, name: true, status: true, verificationRecords: { select: verificationSelect } },
        },
      },
      take: VISIBILITY_POOL_LIMIT,
    }),
    db.opportunity.findMany({
      where: { organizationId, status: "PUBLISHED" },
      select: {
        id: true,
        slug: true,
        title: true,
        type: true,
        deadline: true,
        status: true,
        verificationRecords: { select: verificationSelect },
        organization: {
          select: { id: true, status: true, verificationRecords: { select: verificationSelect } },
        },
      },
      take: VISIBILITY_POOL_LIMIT,
    }),
  ]);

  const now = new Date();
  const services = servicePool
    .filter((service) => isContentRecordPubliclyVisible(service, now))
    .sort((a, b) => compareText(a.title, b.title) || compareText(a.id, b.id))
    .map((service) => ({
      id: service.id,
      slug: service.slug,
      title: service.title,
      kindLabel: service.category,
    }));

  const opportunities = opportunityPool
    .filter((opportunity) => isContentRecordPubliclyVisible(opportunity, now))
    .sort((a, b) => compareText(a.title, b.title) || compareText(a.id, b.id))
    .map((opportunity) => ({
      id: opportunity.id,
      slug: opportunity.slug,
      title: opportunity.title,
      kindLabel: opportunity.type === "EMPLOYMENT" ? "Employment" : opportunity.type === "EDUCATION" ? "Education" : opportunity.type === "TRAINING" ? "Training" : "Scholarship",
    }));

  return { services, opportunities };
}

// ---------------------------------------------------------------------------
// Services
// ---------------------------------------------------------------------------

export async function listPublicServices(
  filters: ServiceSearchFilters,
): Promise<PublicServiceListItemDTO[]> {
  const pool = await db.service.findMany({
    where: { status: "PUBLISHED" },
    select: {
      id: true,
      status: true,
      title: true,
      slug: true,
      summary: true,
      description: true,
      category: true,
      deliveryMode: true,
      division: true,
      district: true,
      organizationId: true,
      organization: {
        select: {
          name: true,
          status: true,
          verificationRecords: { select: verificationSelect },
        },
      },
      verificationRecords: { select: verificationSelect },
    },
    orderBy: [{ title: "asc" }, { id: "asc" }],
    take: VISIBILITY_POOL_LIMIT,
  });

  const now = new Date();
  const query = normalize(filters.q);
  const deliveryMode = filters.deliveryMode as DeliveryMode | "";

  return pool
    .filter((service) => isContentRecordPubliclyVisible(service, now))
    .filter(
      (service) =>
        matchesQuery(query, service.title, service.summary, service.description) &&
        matchesDistrict(filters.district, service.district) &&
        (filters.category === "" || service.category === filters.category) &&
        (deliveryMode === "" || service.deliveryMode === deliveryMode),
    )
    .slice(0, PUBLIC_RESULT_LIMIT)
    .map((service) => ({
      id: service.id,
      title: service.title,
      slug: service.slug,
      category: service.category,
      deliveryMode: service.deliveryMode,
      district: service.district,
      organizationName: service.organization.name,
      summaryPreview: truncateForPreview(service.summary),
    }));
}

export async function getPublicOrganizationBySlug(
  slug: string,
): Promise<PublicOrganizationDetailDTO | null> {
  return getPublicOrganizationByKey({ slug });
}

export async function getPublicServiceByKey(
  key: PublicRecordKey,
): Promise<PublicServiceDetailDTO | null> {
  const service = await db.service.findUnique({
    where: whereFor(key),
    select: {
      id: true,
      status: true,
      title: true,
      slug: true,
      summary: true,
      description: true,
      category: true,
      deliveryMode: true,
      accessibilitySummary: true,
      eligibilitySummary: true,
      contactInstructions: true,
      division: true,
      district: true,
      upazila: true,
      sources: { select: { url: true, title: true, accessedAt: true } },
      verificationRecords: { select: verificationSelect },
      organization: {
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
          verificationRecords: { select: verificationSelect },
        },
      },
    },
  });

  if (!service || !isContentRecordPubliclyVisible(service, new Date())) {
    return null;
  }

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
    organizationSlug: service.organization.slug,
    sources: toSourceSummaries(service.sources),
    verification: toVerificationSummary(service.verificationRecords),
  };
}

// ---------------------------------------------------------------------------
// Opportunities
// ---------------------------------------------------------------------------

export async function listPublicOpportunities(
  filters: OpportunitySearchFilters,
): Promise<PublicOpportunityListItemDTO[]> {
  const pool = await db.opportunity.findMany({
    where: { status: "PUBLISHED" },
    select: {
      id: true,
      status: true,
      title: true,
      slug: true,
      summary: true,
      description: true,
      type: true,
      deadline: true,
      deliveryMode: true,
      inclusionClassification: true,
      division: true,
      district: true,
      organization: {
        select: {
          name: true,
          status: true,
          verificationRecords: { select: verificationSelect },
        },
      },
      verificationRecords: { select: verificationSelect },
    },
    orderBy: [{ slug: "asc" }],
    take: VISIBILITY_POOL_LIMIT,
  });

  const now = new Date();
  const query = normalize(filters.q);
  const deliveryMode = filters.deliveryMode as DeliveryMode | "";
  const type = filters.type as OpportunityType | "";
  const classification = filters.classification as InclusionClassification | "";

  return pool
    .filter((opportunity) => isContentRecordPubliclyVisible(opportunity, now))
    .filter((opportunity) => filters.includeClosed || !isOpportunityExpired(opportunity.deadline, now))
    .filter(
      (opportunity) =>
        matchesQuery(query, opportunity.title, opportunity.summary, opportunity.description) &&
        matchesDistrict(filters.district, opportunity.district) &&
        (type === "" || opportunity.type === type) &&
        (classification === "" || opportunity.inclusionClassification === classification) &&
        (deliveryMode === "" || opportunity.deliveryMode === deliveryMode),
    )
    .sort(sortOpportunitiesForPublicList(now))
    .slice(0, PUBLIC_RESULT_LIMIT)
    .map((opportunity) => ({
      id: opportunity.id,
      title: opportunity.title,
      slug: opportunity.slug,
      type: opportunity.type,
      inclusionClassification: opportunity.inclusionClassification,
      deliveryMode: opportunity.deliveryMode,
      district: opportunity.district,
      organizationName: opportunity.organization.name,
      deadlineDate: opportunity.deadline ? formatBangladeshDate(opportunity.deadline) : null,
      isClosed: isOpportunityExpired(opportunity.deadline, now),
      summaryPreview: truncateForPreview(opportunity.summary),
    }));
}

/**
 * Deterministic public ordering: open opportunities first, then by earliest
 * Bangladesh-interpreted deadline (records without a deadline last within
 * their group), with the slug as a deterministic secondary comparison.
 */
function sortOpportunitiesForPublicList(now: Date) {
  return (
    a: { slug: string; deadline: Date | null },
    b: { slug: string; deadline: Date | null },
  ): number => {
    const aClosed = isOpportunityExpired(a.deadline, now);
    const bClosed = isOpportunityExpired(b.deadline, now);
    if (aClosed !== bClosed) {
      return aClosed ? 1 : -1;
    }
    const aDeadline = a.deadline?.getTime() ?? Number.POSITIVE_INFINITY;
    const bDeadline = b.deadline?.getTime() ?? Number.POSITIVE_INFINITY;
    if (aDeadline !== bDeadline) {
      return aDeadline - bDeadline;
    }
    return compareText(a.slug, b.slug);
  };
}

export async function getPublicServiceBySlug(
  slug: string,
): Promise<PublicServiceDetailDTO | null> {
  return getPublicServiceByKey({ slug });
}

export async function getPublicOpportunityByKey(
  key: PublicRecordKey,
): Promise<PublicOpportunityDetailDTO | null> {
  const opportunity = await db.opportunity.findUnique({
    where: whereFor(key),
    select: {
      id: true,
      status: true,
      title: true,
      slug: true,
      summary: true,
      description: true,
      type: true,
      applicationUrl: true,
      activeFrom: true,
      deadline: true,
      deliveryMode: true,
      inclusionClassification: true,
      disabilityEligibilitySummary: true,
      eligibilitySummary: true,
      educationRequirement: true,
      minimumAge: true,
      maximumAge: true,
      employmentType: true,
      compensationSummary: true,
      division: true,
      district: true,
      upazila: true,
      sources: { select: { url: true, title: true, accessedAt: true } },
      verificationRecords: { select: verificationSelect },
      organization: {
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
          verificationRecords: { select: verificationSelect },
        },
      },
    },
  });

  if (!opportunity || !isContentRecordPubliclyVisible(opportunity, new Date())) {
    return null;
  }

  return {
    id: opportunity.id,
    title: opportunity.title,
    slug: opportunity.slug,
    type: opportunity.type,
    summary: opportunity.summary,
    description: opportunity.description,
    applicationUrl: opportunity.applicationUrl,
    activeFromDate: opportunity.activeFrom ? formatBangladeshDate(opportunity.activeFrom) : null,
    deadlineDate: opportunity.deadline ? formatBangladeshDate(opportunity.deadline) : null,
    isClosed: isOpportunityExpired(opportunity.deadline, new Date()),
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
    organizationSlug: opportunity.organization.slug,
    sources: toSourceSummaries(opportunity.sources),
    verification: toVerificationSummary(opportunity.verificationRecords),
  };
}

export async function getPublicOpportunityBySlug(
  slug: string,
): Promise<PublicOpportunityDetailDTO | null> {
  return getPublicOpportunityByKey({ slug });
}

// ---------------------------------------------------------------------------
// Filter vocabularies derived from currently visible public records
// ---------------------------------------------------------------------------

export async function listPublicServiceCategories(): Promise<string[]> {
  const pool = await db.service.findMany({
    where: { status: "PUBLISHED" },
    select: {
      category: true,
      status: true,
      verificationRecords: { select: verificationSelect },
      organization: {
        select: { id: true, status: true, verificationRecords: { select: verificationSelect } },
      },
    },
    take: VISIBILITY_POOL_LIMIT,
  });
  const now = new Date();
  const categories = new Set<string>();
  for (const service of pool) {
    if (isContentRecordPubliclyVisible(service, now)) {
      categories.add(service.category);
    }
  }
  return [...categories].sort(compareText).slice(0, VOCABULARY_LIMIT);
}

export async function listPublicDistricts(): Promise<string[]> {
  const [organizations, services, opportunities] = await Promise.all([
    db.organization.findMany({
      where: { status: "PUBLISHED" },
      select: { id: true, status: true, district: true, verificationRecords: { select: verificationSelect } },
      take: VISIBILITY_POOL_LIMIT,
    }),
    db.service.findMany({
      where: { status: "PUBLISHED" },
      select: {
        id: true,
        status: true,
        district: true,
        verificationRecords: { select: verificationSelect },
        organization: {
          select: { id: true, status: true, verificationRecords: { select: verificationSelect } },
        },
      },
      take: VISIBILITY_POOL_LIMIT,
    }),
    db.opportunity.findMany({
      where: { status: "PUBLISHED" },
      select: {
        id: true,
        status: true,
        district: true,
        verificationRecords: { select: verificationSelect },
        organization: {
          select: { id: true, status: true, verificationRecords: { select: verificationSelect } },
        },
      },
      take: VISIBILITY_POOL_LIMIT,
    }),
  ]);

  const now = new Date();
  const districts = new Set<string>();
  for (const organization of organizations) {
    if (isOrganizationPubliclyVisible(organization, now) && organization.district) {
      districts.add(organization.district);
    }
  }
  for (const record of [...services, ...opportunities]) {
    if (isContentRecordPubliclyVisible(record, now) && record.district) {
      districts.add(record.district);
    }
  }
  return [...districts].sort(compareText).slice(0, VOCABULARY_LIMIT);
}
