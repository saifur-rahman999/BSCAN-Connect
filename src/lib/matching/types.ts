export const matchWeights = {
  needOrCategory: 30,
  location: 15,
  disabilityInclusion: 15,
  education: 10,
  skills: 10,
  age: 10,
  accessibility: 5,
  deliveryMethod: 5,
} as const;

export type MatchCriterion = keyof typeof matchWeights;
export type CriterionAssessment = "MATCH" | "PARTIAL" | "NO_MATCH" | "UNKNOWN";

export interface MatchReason {
  criterion: MatchCriterion;
  assessment: CriterionAssessment;
  explanation: string;
  earnedWeight: number;
  possibleWeight: number;
}

export interface MatchCandidateInput {
  recordId: string;
  recordType: "SERVICE" | "OPPORTUNITY";
  contentStatus: "PUBLISHED";
  activeFrom?: Date | null;
  deadline?: Date | null;
  mandatoryCriteria: readonly MandatoryCriterion[];
}

export interface MandatoryCriterion {
  label: string;
  result: "PASS" | "FAIL" | "UNKNOWN";
}

export interface PrivateMatchProfile {
  userId: string;
  matchingConsent: true;
  needs: readonly string[];
  location?: string;
  disabilityContext: readonly string[];
  education?: string;
  skills: readonly string[];
  accessibilityPreferences: readonly string[];
  preferredDeliveryMethod?: string;
  /**
   * Added additively for Demo Phase 2. All fields remain optional so unknown
   * facts stay unknown; the matcher never infers them.
   */
  ageYears?: number;
  gender?: string;
  interestedOpportunityTypes?: readonly string[];
  willingToRelocate?: boolean;
}

export interface MatchExplanation {
  label: "Potential match";
  score: number;
  confidence: number;
  reasons: readonly MatchReason[];
  missingInformation: readonly string[];
  disclaimer: string;
}

export interface MatchOutcome {
  candidateId: string;
  eligibleForRanking: boolean;
  excludedReasons: readonly string[];
  explanation?: MatchExplanation;
}
