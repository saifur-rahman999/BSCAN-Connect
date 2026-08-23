import "server-only";

import { db } from "@/lib/db";
import { isContentRecordPubliclyVisible } from "@/lib/public/visibility";
import type {
  OpportunityMatchCandidate,
  ServiceMatchCandidate,
} from "@/lib/matching/candidates";

/**
 * Match candidate loaders. They enforce the SAME centralized public visibility
 * policy as the public repository (published + currently verified + visible
 * parent organization), so a record that is hidden from guests can never be
 * matched either. No personalized or profile data passes through here.
 */

const verificationSelect = {
  id: true,
  status: true,
  createdAt: true,
  verifiedAt: true,
  nextReviewAt: true,
} as const;

export async function loadServiceMatchCandidate(
  serviceId: string,
  now: Date,
): Promise<ServiceMatchCandidate | null> {
  const service = await db.service.findUnique({
    where: { id: serviceId },
    select: {
      id: true,
      status: true,
      category: true,
      division: true,
      district: true,
      deliveryMode: true,
      accessibilitySummary: true,
      verificationRecords: { select: verificationSelect },
      organization: {
        select: { id: true, status: true, verificationRecords: { select: verificationSelect } },
      },
    },
  });

  if (!service || !isContentRecordPubliclyVisible(service, now)) {
    return null;
  }

  return {
    recordId: service.id,
    recordType: "SERVICE",
    contentStatus: service.status,
    category: service.category,
    division: service.division,
    district: service.district,
    deliveryMode: service.deliveryMode,
    accessibilitySummary: service.accessibilitySummary,
  };
}

export async function loadOpportunityMatchCandidate(
  opportunityId: string,
  now: Date,
): Promise<OpportunityMatchCandidate | null> {
  const opportunity = await db.opportunity.findUnique({
    where: { id: opportunityId },
    select: {
      id: true,
      status: true,
      type: true,
      division: true,
      district: true,
      deliveryMode: true,
      inclusionClassification: true,
      educationRequirement: true,
      minimumAge: true,
      maximumAge: true,
      activeFrom: true,
      deadline: true,
      eligibility: {
        where: { isMandatory: true },
        select: { criterionType: true, operator: true, value: true },
      },
      verificationRecords: { select: verificationSelect },
      organization: {
        select: { id: true, status: true, verificationRecords: { select: verificationSelect } },
      },
    },
  });

  if (!opportunity || !isContentRecordPubliclyVisible(opportunity, now)) {
    return null;
  }

  return {
    recordId: opportunity.id,
    recordType: "OPPORTUNITY",
    contentStatus: opportunity.status,
    opportunityType: opportunity.type,
    division: opportunity.division,
    district: opportunity.district,
    deliveryMode: opportunity.deliveryMode,
    inclusionClassification: opportunity.inclusionClassification,
    educationRequirement: opportunity.educationRequirement,
    minimumAge: opportunity.minimumAge,
    maximumAge: opportunity.maximumAge,
    activeFrom: opportunity.activeFrom,
    deadline: opportunity.deadline,
    mandatoryCriteria: opportunity.eligibility.map((criterion) => ({
      criterionType: criterion.criterionType,
      operator: criterion.operator,
      value: criterion.value,
    })),
  };
}
