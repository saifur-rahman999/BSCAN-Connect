import type {
  DeliveryMode,
  InclusionClassification,
  OpportunityType,
} from "@/generated/prisma/client";
import type { MatchCriterion } from "@/lib/matching/types";

/**
 * Typed candidate adapters for the matcher. Services and opportunities have
 * genuinely different structured fields, so they use distinct candidate types
 * and distinct assessment functions; only scoring and explanation assembly are
 * shared.
 *
 * SERVICE criteria (fixed possible weight = 55):
 *   needOrCategory(30) + location(15) + deliveryMethod(5) + accessibility(5)
 *   Services have NO structured mandatory eligibility rows, so no mandatory
 *   exclusion is ever produced for a service. Free-text eligibility summaries
 *   are never parsed as machine-enforced rules.
 *
 * OPPORTUNITY criteria (fixed possible weight = 85):
 *   needOrCategory(30) + location(15) + disabilityInclusion(15) +
 *   education(10) + age(10) + deliveryMethod(5)
 *   Skills and accessibility do not appear because the Opportunity model has
 *   no structured fields for them; they never earn or consume weight.
 *   Mandatory structured OpportunityEligibility rules may exclude explicitly.
 */

export type MandatoryCriterionInput = {
  criterionType:
    | "DISABILITY"
    | "AGE"
    | "LOCATION"
    | "EDUCATION"
    | "SKILL"
    | "GENDER"
    | "ACCESSIBILITY"
    | "DELIVERY_METHOD"
    | "OTHER";
  operator: string;
  value: string;
};

export type ServiceMatchCandidate = {
  recordId: string;
  recordType: "SERVICE";
  contentStatus: string;
  category: string;
  division: string | null;
  district: string | null;
  deliveryMode: DeliveryMode;
  accessibilitySummary: string | null;
};

export type OpportunityMatchCandidate = {
  recordId: string;
  recordType: "OPPORTUNITY";
  contentStatus: string;
  opportunityType: OpportunityType;
  division: string | null;
  district: string | null;
  deliveryMode: DeliveryMode;
  inclusionClassification: InclusionClassification;
  educationRequirement: string | null;
  minimumAge: number | null;
  maximumAge: number | null;
  activeFrom: Date | null;
  deadline: Date | null;
  mandatoryCriteria: readonly MandatoryCriterionInput[];
};

export type CriterionAssessmentResult = {
  criterion: MatchCriterion;
  assessment: "MATCH" | "PARTIAL" | "NO_MATCH" | "UNKNOWN";
  message: string;
};

export type MandatoryEvaluationResult = {
  result: "PASS" | "FAIL" | "UNKNOWN";
  /** General criterion class safe to show the user, e.g. "education". */
  areaLabel?: string;
};
