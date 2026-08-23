import { describe, expect, it } from "vitest";

import {
  evaluateOpportunityMatch,
  evaluateServiceMatch,
  OPPORTUNITY_POSSIBLE_WEIGHT,
  SERVICE_POSSIBLE_WEIGHT,
} from "./engine";
import type {
  OpportunityMatchCandidate,
  ServiceMatchCandidate,
} from "./candidates";
import type { PrivateMatchProfile } from "./types";
import { enMessages } from "@/i18n/messages/en";

const now = new Date("2026-08-20T06:00:00.000Z");

const consentingProfile: PrivateMatchProfile = {
  userId: "user-1",
  matchingConsent: true,
  needs: ["SKILLS_TRAINING"],
  location: "dhaka",
  disabilityContext: ["PHYSICAL"],
  education: "Bachelor",
  skills: ["COMPUTER"],
  accessibilityPreferences: ["SCREEN_READER"],
  preferredDeliveryMethod: "REMOTE",
  ageYears: 28,
  interestedOpportunityTypes: ["EMPLOYMENT"],
  willingToRelocate: false,
};

function serviceCandidate(overrides: Partial<ServiceMatchCandidate> = {}): ServiceMatchCandidate {
  return {
    recordId: "svc-1",
    recordType: "SERVICE",
    contentStatus: "PUBLISHED",
    category: "SKILLS_TRAINING",
    division: "Dhaka",
    district: "Dhaka",
    deliveryMode: "REMOTE",
    accessibilitySummary: null,
    ...overrides,
  };
}

function opportunityCandidate(
  overrides: Partial<OpportunityMatchCandidate> = {},
): OpportunityMatchCandidate {
  return {
    recordId: "opp-1",
    recordType: "OPPORTUNITY",
    contentStatus: "PUBLISHED",
    opportunityType: "EMPLOYMENT",
    division: "Dhaka",
    district: "Dhaka",
    deliveryMode: "REMOTE",
    inclusionClassification: "EXPLICITLY_INCLUSIVE",
    educationRequirement: null,
    minimumAge: null,
    maximumAge: null,
    activeFrom: null,
    deadline: new Date("2027-01-01T00:00:00.000Z"),
    mandatoryCriteria: [],
    ...overrides,
  };
}

describe("service matcher semantics", () => {
  it("never invents mandatory exclusions for services", () => {
    const outcome = evaluateServiceMatch(
      { ...consentingProfile, needs: ["SOMETHING_ELSE"] },
      serviceCandidate(),
    );
    // A category non-match lowers the score but must NOT exclude the service.
    expect(outcome.eligibleForRanking).toBe(true);
    expect(outcome.explanation?.label).toBe(enMessages.matching.potentialMatchLabel);
  });

  it("produces positive reasons and a missing-information warning for unknown accessibility", () => {
    const outcome = evaluateServiceMatch(consentingProfile, serviceCandidate());
    expect(outcome.explanation).toBeDefined();
    const messages = outcome.explanation!.reasons.map((reason) => reason.explanation);
    expect(messages).toContain(enMessages.matching.categoryMatch);
    expect(messages).toContain(enMessages.matching.locationMatch);
    expect(messages).toContain(enMessages.matching.deliveryMatch);
    expect(outcome.explanation!.missingInformation).toContain(
      enMessages.matching.accessibilityUnknown,
    );
  });

  it("gives partial credit when the listing describes accessibility features", () => {
    const outcome = evaluateServiceMatch(consentingProfile, serviceCandidate({ accessibilitySummary: "Ramp access described." }));
    expect(
      outcome.explanation!.missingInformation.some((entry) =>
        entry.includes("accessibility"),
      ),
    ).toBe(false);
    expect(
      outcome.explanation!.reasons.some((reason) => reason.criterion === "accessibility"),
    ).toBe(true);
  });

  it("uses the fixed service denominator so scores are deterministic", () => {
    const full = evaluateServiceMatch(consentingProfile, serviceCandidate({ accessibilitySummary: "Described" }));
    // All four criteria MATCH/PARTIAL: category 30 + location 15 + delivery 5 +
    // accessibility half of 5 => 52.5/55.
    expect(full.explanation!.score).toBe(Math.round((52.5 / SERVICE_POSSIBLE_WEIGHT) * 100));
    expect(SERVICE_POSSIBLE_WEIGHT).toBe(55);
  });

  it("warns instead of scoring when profile support needs are missing", () => {
    const outcome = evaluateServiceMatch(
      { ...consentingProfile, needs: [] },
      serviceCandidate({ category: "PHYSIOTHERAPY" }),
    );
    expect(outcome.eligibleForRanking).toBe(true);
    expect(outcome.explanation!.missingInformation).toContain(enMessages.matching.needsMissing);
  });
});

describe("opportunity matcher semantics", () => {
  it("produces a strong explainable match for aligned facts", () => {
    const outcome = evaluateOpportunityMatch(consentingProfile, opportunityCandidate(), now);
    expect(outcome.eligibleForRanking).toBe(true);
    expect(outcome.explanation!.label).toBe(enMessages.matching.potentialMatchLabel);
    const messages = outcome.explanation!.reasons.map((reason) => reason.explanation);
    expect(messages).toContain(enMessages.matching.opportunityTypeMatch);
    expect(messages).toContain(enMessages.matching.disabilityInclusiveMatch);
    expect(outcome.explanation!.disclaimer).toContain("potential match");
  });

  it("excludes expired opportunities using Bangladesh-local end-of-day semantics", () => {
    const yesterdayEnd = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const outcome = evaluateOpportunityMatch(
      consentingProfile,
      opportunityCandidate({ deadline: yesterdayEnd }),
      now,
    );
    expect(outcome.eligibleForRanking).toBe(false);
    expect(outcome.excludedReasons).toEqual([enMessages.matching.deadlinePassed]);
  });

  it("keeps unknown mandatory facts as potential matches with warnings", () => {
    const outcome = evaluateOpportunityMatch(
      { ...consentingProfile, education: undefined },
      opportunityCandidate({
        mandatoryCriteria: [
          { criterionType: "EDUCATION", operator: "INCLUDES_ANY", value: "HSC" },
        ],
        educationRequirement: "HSC",
      }),
      now,
    );
    expect(outcome.eligibleForRanking).toBe(true);
    expect(
      outcome.explanation!.missingInformation.some((entry) =>
        entry.toLowerCase().includes("needs confirmation"),
      ),
    ).toBe(true);
    // Unknown mandatory facts reduce confidence but never produce a reason.
  });

  it("excludes on an explicit mandatory contradiction WITHOUT echoing private values", () => {
    const outcome = evaluateOpportunityMatch(
      { ...consentingProfile, disabilityContext: ["VISUAL"] },
      opportunityCandidate({
        inclusionClassification: "PWD_RESERVED",
        mandatoryCriteria: [
          { criterionType: "DISABILITY", operator: "INCLUDES_ANY", value: "HEARING" },
        ],
      }),
      now,
    );
    expect(outcome.eligibleForRanking).toBe(false);
    const serialized = JSON.stringify(outcome);
    expect(serialized).not.toContain("VISUAL");
    expect(serialized).not.toContain("HEARING");
    expect(serialized).toContain(enMessages.matching.excludedGeneric);
  });

  it("never treats an unrecorded disability context as a contradiction", () => {
    const outcome = evaluateOpportunityMatch(
      { ...consentingProfile, disabilityContext: [] },
      opportunityCandidate({
        inclusionClassification: "PWD_RESERVED",
        mandatoryCriteria: [
          { criterionType: "DISABILITY", operator: "INCLUDES_ANY", value: "HEARING" },
        ],
      }),
      now,
    );
    expect(outcome.eligibleForRanking).toBe(true);
  });

  it("treats GENERAL_UNVERIFIED as never disability-specific", () => {
    const outcome = evaluateOpportunityMatch(
      consentingProfile,
      opportunityCandidate({ inclusionClassification: "GENERAL_UNVERIFIED" }),
      now,
    );
    expect(outcome.eligibleForRanking).toBe(true);
    const serialized = JSON.stringify(outcome.explanation);
    expect(serialized).not.toContain("Reserved for persons with disabilities");
    expect(serialized).not.toContain("Explicitly inclusive");
    expect(outcome.explanation!.missingInformation.join(" ")).toContain("General (unverified)");
  });

  it("uses the fixed opportunity denominator and deterministic arithmetic", () => {
    expect(OPPORTUNITY_POSSIBLE_WEIGHT).toBe(85);
    const first = evaluateOpportunityMatch(consentingProfile, opportunityCandidate(), now);
    const second = evaluateOpportunityMatch(consentingProfile, opportunityCandidate(), now);
    expect(first).toEqual(second);
  });

  it("scores known non-matches as zero weight while remaining potential matches", () => {
    const outcome = evaluateOpportunityMatch(
      { ...consentingProfile, interestedOpportunityTypes: ["TRAINING"] },
      opportunityCandidate(),
      now,
    );
    expect(outcome.eligibleForRanking).toBe(true);
    expect(
      outcome.explanation!.reasons.some((reason) => reason.criterion === "needOrCategory"),
    ).toBe(false);
  });
});


