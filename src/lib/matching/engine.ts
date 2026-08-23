import { isOpportunityExpired } from "@/lib/admin/deadline";
import { enMessages } from "@/i18n/messages/en";
import type {
  CriterionAssessmentResult,
  OpportunityMatchCandidate,
  ServiceMatchCandidate,
} from "@/lib/matching/candidates";
import { evaluateMandatoryCriterion } from "@/lib/matching/mandatory";
import {
  matchWeights,
  type MatchExplanation,
  type MatchOutcome,
  type MatchReason,
  type PrivateMatchProfile,
} from "@/lib/matching/types";

const messages = enMessages.matching;

/**
 * Deterministic, explainable potential-match engine (Demo Phase 2).
 *
 * - The loader passes only currently publicly visible candidates; the engine
 *   re-checks the status gate and the Bangladesh-local deadline gates
 *   defensively with an injectable clock.
 * - Unknown facts earn zero weight, reduce confidence, and produce a
 *   missing-information warning; they never increase rank.
 * - Denominators are fixed per entity type (services 55, opportunities 85).
 * - Explanations never echo private profile values; they reference stated
 *   preferences generically.
 * - Pure functions only: nothing persists, caches, or logs.
 */

export const SERVICE_POSSIBLE_WEIGHT =
  matchWeights.needOrCategory +
  matchWeights.location +
  matchWeights.deliveryMethod +
  matchWeights.accessibility;

export const OPPORTUNITY_POSSIBLE_WEIGHT =
  matchWeights.needOrCategory +
  matchWeights.location +
  matchWeights.disabilityInclusion +
  matchWeights.education +
  matchWeights.age +
  matchWeights.deliveryMethod;

function normalizeText(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

function excluded(recordId: string, reasons: readonly string[]): MatchOutcome {
  return {
    candidateId: recordId,
    eligibleForRanking: false,
    excludedReasons: reasons,
    explanation: undefined,
  };
}

function outcomeFromAssessments(
  recordId: string,
  possibleWeight: number,
  assessments: readonly CriterionAssessmentResult[],
): MatchOutcome {
  let earned = 0;
  let known = 0;
  const reasons: MatchReason[] = [];
  const missingInformation: string[] = [];

  for (const assessment of assessments) {
    const weight = matchWeights[assessment.criterion];
    switch (assessment.assessment) {
      case "MATCH":
        earned += weight;
        known += weight;
        break;
      case "PARTIAL":
        earned += weight / 2;
        known += weight;
        break;
      case "NO_MATCH":
        known += weight;
        break;
      case "UNKNOWN":
        missingInformation.push(assessment.message);
        break;
    }
    if (assessment.assessment === "MATCH" || assessment.assessment === "PARTIAL") {
      reasons.push({
        criterion: assessment.criterion,
        assessment: assessment.assessment,
        explanation: assessment.message,
        earnedWeight:
          assessment.assessment === "MATCH" ? weight : Math.round(weight / 2),
        possibleWeight: weight,
      });
    }
  }

  const explanation: MatchExplanation = {
    label: messages.potentialMatchLabel,
    score: Math.round((earned / possibleWeight) * 100),
    confidence: Math.round((known / possibleWeight) * 100),
    reasons,
    missingInformation,
    disclaimer: messages.disclaimer,
  };

  return {
    candidateId: recordId,
    eligibleForRanking: true,
    excludedReasons: [],
    explanation,
  };
}

// ---------------------------------------------------------------------------
// Shared weighted assessments (location, delivery method)
// ---------------------------------------------------------------------------

function assessLocation(
  profile: PrivateMatchProfile,
  candidateDivision: string | null,
  candidateDistrict: string | null,
): CriterionAssessmentResult {
  const userLocation = normalizeText(profile.location);
  const candidateLocations = [normalizeText(candidateDistrict), normalizeText(candidateDivision)].filter(
    (entry) => entry !== "",
  );

  if (userLocation === "" && !(profile.willingToRelocate === true)) {
    return {
      criterion: "location",
      assessment: "UNKNOWN",
      message: messages.locationUnknown,
    };
  }

  if (candidateLocations.length === 0) {
    return {
      criterion: "location",
      assessment: "UNKNOWN",
      message: messages.locationUnknown,
    };
  }

  if (userLocation !== "" && candidateLocations.includes(userLocation)) {
    return {
      criterion: "location",
      assessment: "MATCH",
      message: messages.locationMatch,
    };
  }

  if (profile.willingToRelocate === true) {
    return {
      criterion: "location",
      assessment: "PARTIAL",
      message: messages.locationPartialRelocation,
    };
  }

  if (userLocation !== "") {
    return {
      criterion: "location",
      assessment: "NO_MATCH",
      message: messages.locationMismatch,
    };
  }

  return {
    criterion: "location",
    assessment: "UNKNOWN",
    message: messages.locationUnknown,
  };
}

function assessDeliveryMethod(
  profile: PrivateMatchProfile,
  candidateMode: string,
): CriterionAssessmentResult {
  const preferred = normalizeText(profile.preferredDeliveryMethod);
  if (preferred === "" || candidateMode === "NOT_SPECIFIED") {
    return {
      criterion: "deliveryMethod",
      assessment: "UNKNOWN",
      message: messages.deliveryUnknown,
    };
  }
  if (preferred === normalizeText(candidateMode)) {
    return {
      criterion: "deliveryMethod",
      assessment: "MATCH",
      message: messages.deliveryMatch,
    };
  }
  return {
    criterion: "deliveryMethod",
    assessment: "NO_MATCH",
    message: messages.deliveryMismatch,
  };
}

// ---------------------------------------------------------------------------
// Opportunity-specific assessments
// ---------------------------------------------------------------------------

function assessOpportunityTypeInterest(
  profile: PrivateMatchProfile,
  candidateType: string,
): CriterionAssessmentResult {
  const interests = (profile.interestedOpportunityTypes ?? []).map(normalizeText);
  if (interests.length === 0) {
    return {
      criterion: "needOrCategory",
      assessment: "UNKNOWN",
      message: messages.opportunityTypesMissing,
    };
  }
  if (interests.includes(normalizeText(candidateType))) {
    return {
      criterion: "needOrCategory",
      assessment: "MATCH",
      message: messages.opportunityTypeMatch,
    };
  }
  return {
    criterion: "needOrCategory",
    assessment: "NO_MATCH",
    message: messages.opportunityTypeMismatch,
  };
}

function assessDisabilityInclusion(
  profile: PrivateMatchProfile,
  classification: string,
): CriterionAssessmentResult {
  const hasContext = profile.disabilityContext.some((entry) => entry.trim() !== "");
  if (classification === "PWD_RESERVED") {
    if (!hasContext) {
      return {
        criterion: "disabilityInclusion",
        assessment: "UNKNOWN",
        message: messages.disabilityContextMissingForInclusive,
      };
    }
    return {
      criterion: "disabilityInclusion",
      assessment: "MATCH",
      message: messages.disabilityReservedMatch,
    };
  }
  if (classification === "EXPLICITLY_INCLUSIVE") {
    if (!hasContext) {
      return {
        criterion: "disabilityInclusion",
        assessment: "UNKNOWN",
        message: messages.disabilityContextMissingForInclusive,
      };
    }
    return {
      criterion: "disabilityInclusion",
      assessment: "MATCH",
      message: messages.disabilityInclusiveMatch,
    };
  }
  // GENERAL_UNVERIFIED is never described as disability-specific or accessible.
  return {
    criterion: "disabilityInclusion",
    assessment: "UNKNOWN",
    message: messages.disabilityInclusionUnverified,
  };
}

function assessAge(
  profile: PrivateMatchProfile,
  minimumAge: number | null,
  maximumAge: number | null,
): CriterionAssessmentResult {
  if (profile.ageYears === undefined || (minimumAge === null && maximumAge === null)) {
    return {
      criterion: "age",
      assessment: "UNKNOWN",
      message: messages.ageUnknown,
    };
  }
  const aboveMinimum = minimumAge === null || profile.ageYears >= minimumAge;
  const belowMaximum = maximumAge === null || profile.ageYears <= maximumAge;
  if (aboveMinimum && belowMaximum) {
    return {
      criterion: "age",
      assessment: "MATCH",
      message: messages.ageMatch,
    };
  }
  return {
    criterion: "age",
    assessment: "NO_MATCH",
    message: messages.ageMismatch,
  };
}

function assessEducation(
  profile: PrivateMatchProfile,
  requirement: string | null,
): CriterionAssessmentResult {
  // Free-text education fields are compared only on an exact case-insensitive
  // match; any other combination stays unknown rather than claiming a mismatch.
  if (!requirement || !profile.education) {
    return {
      criterion: "education",
      assessment: "UNKNOWN",
      message: messages.educationUnknown,
    };
  }
  if (normalizeText(requirement) === normalizeText(profile.education)) {
    return {
      criterion: "education",
      assessment: "MATCH",
      message: messages.educationMatch,
    };
  }
  return {
    criterion: "education",
    assessment: "UNKNOWN",
    message: messages.educationUnknown,
  };
}

// ---------------------------------------------------------------------------
// Service-specific assessments
// ---------------------------------------------------------------------------

function assessServiceCategory(
  profile: PrivateMatchProfile,
  category: string,
): CriterionAssessmentResult {
  const needs = profile.needs.map(normalizeText).filter((entry) => entry !== "");
  if (needs.length === 0) {
    return {
      criterion: "needOrCategory",
      assessment: "UNKNOWN",
      message: messages.needsMissing,
    };
  }
  const normalizedCategory = normalizeText(category);
  const overlaps = needs.some(
    (need) => need === normalizedCategory || normalizedCategory.includes(need) || need.includes(normalizedCategory),
  );
  if (overlaps) {
    return {
      criterion: "needOrCategory",
      assessment: "MATCH",
      message: messages.categoryMatch,
    };
  }
  return {
    criterion: "needOrCategory",
    assessment: "NO_MATCH",
    message: messages.categoryMismatch,
  };
}

function assessServiceAccessibility(
  profile: PrivateMatchProfile,
  accessibilitySummary: string | null,
): CriterionAssessmentResult {
  const preferences = profile.accessibilityPreferences.filter((entry) => entry.trim() !== "");
  if (preferences.length === 0) {
    return {
      criterion: "accessibility",
      assessment: "UNKNOWN",
      message: messages.accessibilityPreferencesMissing,
    };
  }
  if (!accessibilitySummary || accessibilitySummary.trim() === "") {
    return {
      criterion: "accessibility",
      assessment: "UNKNOWN",
      message: messages.accessibilityUnknown,
    };
  }
  return {
    criterion: "accessibility",
    assessment: "PARTIAL",
    message: messages.accessibilityPartial,
  };
}

// ---------------------------------------------------------------------------
// Public evaluation entry points
// ---------------------------------------------------------------------------

export function evaluateServiceMatch(
  profile: PrivateMatchProfile,
  candidate: ServiceMatchCandidate,
): MatchOutcome {
  if (candidate.contentStatus !== "PUBLISHED") {
    return excluded(candidate.recordId, [messages.notCurrentlyAvailable]);
  }

  const assessments: CriterionAssessmentResult[] = [
    assessServiceCategory(profile, candidate.category),
    assessLocation(profile, candidate.division, candidate.district),
    assessDeliveryMethod(profile, candidate.deliveryMode),
    assessServiceAccessibility(profile, candidate.accessibilitySummary),
  ];

  return outcomeFromAssessments(candidate.recordId, SERVICE_POSSIBLE_WEIGHT, assessments);
}

export function evaluateOpportunityMatch(
  profile: PrivateMatchProfile,
  candidate: OpportunityMatchCandidate,
  now: Date,
): MatchOutcome {
  if (candidate.contentStatus !== "PUBLISHED") {
    return excluded(candidate.recordId, [messages.notCurrentlyAvailable]);
  }
  if (candidate.activeFrom && now.getTime() < candidate.activeFrom.getTime()) {
    return excluded(candidate.recordId, [messages.notActiveYet]);
  }
  if (isOpportunityExpired(candidate.deadline, now)) {
    return excluded(candidate.recordId, [messages.deadlinePassed]);
  }

  for (const criterion of candidate.mandatoryCriteria) {
    const result = evaluateMandatoryCriterion(profile, criterion);
    if (result.result === "FAIL") {
      return excluded(candidate.recordId, [
        result.areaLabel
          ? `${messages.excludedGeneric} ${messages.excludedAreaPrefix} ${result.areaLabel}.`
          : messages.excludedGeneric,
      ]);
    }
  }

  const mandatoryWarnings = candidate.mandatoryCriteria
    .map((criterion) => evaluateMandatoryCriterion(profile, criterion))
    .filter((result) => result.result === "UNKNOWN")
    .map((result) =>
      result.areaLabel
        ? `Mandatory requirement needs confirmation (${result.areaLabel}).`
        : "A mandatory requirement could not be compared and needs confirmation.",
    );

  const assessments: CriterionAssessmentResult[] = [
    assessOpportunityTypeInterest(profile, candidate.opportunityType),
    assessLocation(profile, candidate.division, candidate.district),
    assessDisabilityInclusion(profile, candidate.inclusionClassification),
    assessAge(profile, candidate.minimumAge, candidate.maximumAge),
    assessEducation(profile, candidate.educationRequirement),
    assessDeliveryMethod(profile, candidate.deliveryMode),
  ];

  const outcome = outcomeFromAssessments(
    candidate.recordId,
    OPPORTUNITY_POSSIBLE_WEIGHT,
    assessments,
  );
  if (outcome.explanation && mandatoryWarnings.length > 0) {
    outcome.explanation = {
      ...outcome.explanation,
      confidence: Math.max(0, outcome.explanation.confidence - mandatoryWarnings.length * 5),
      missingInformation: [...mandatoryWarnings, ...outcome.explanation.missingInformation],
    };
  }
  return outcome;
}

