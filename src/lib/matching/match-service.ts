import "server-only";

import type { CurrentUser } from "@/lib/auth/active-user";
import {
  evaluateOpportunityMatch,
  evaluateServiceMatch,
} from "@/lib/matching/engine";
import {
  loadOpportunityMatchCandidate,
  loadServiceMatchCandidate,
} from "@/lib/matching/candidate-loader";
import {
  hasActiveMatchingConsent,
  loadMinimalConsentState,
  loadPrivateMatchProfile,
} from "@/lib/matching/profile-adapter";
import type { MatchExplanation } from "@/lib/matching/types";

/**
 * Personalized match orchestration with the mandatory order:
 *   1. authenticate (caller passes the session user or null);
 *   2. verify exact PWD_USER role;
 *   3. load minimal consent state only;
 *   4. verify active matching consent;
 *   5. only then load the private match profile;
 *   6. compute the match server-side;
 *   7. return ONLY the allowlisted explanation DTO.
 *
 * Nothing is cached, persisted, or logged. Non-PwD roles and non-consenting
 * users receive no personalized computation at all (data minimization), and
 * guests receive a stable prompt instead of personalized output.
 */

export type MatchPanelDTO =
  | { kind: "match"; explanation: MatchExplanation }
  | { kind: "excluded"; reasons: readonly string[] }
  | { kind: "consent-required" }
  | null;

export async function buildServiceMatchPanel(
  serviceId: string,
  sessionUser: CurrentUser | null,
): Promise<MatchPanelDTO> {
  if (!sessionUser || sessionUser.role !== "PWD_USER") {
    return null;
  }

  const consentState = await loadMinimalConsentState(sessionUser.id);
  if (!hasActiveMatchingConsent(consentState)) {
    return { kind: "consent-required" };
  }

  const now = new Date();
  const [profile, candidate] = await Promise.all([
    loadPrivateMatchProfile(sessionUser, now),
    loadServiceMatchCandidate(serviceId, now),
  ]);
  if (!profile || !candidate) {
    return null;
  }

  const outcome = evaluateServiceMatch(profile, candidate);
  if (!outcome.eligibleForRanking || !outcome.explanation) {
    return { kind: "excluded", reasons: outcome.excludedReasons };
  }
  return { kind: "match", explanation: outcome.explanation };
}

export async function buildOpportunityMatchPanel(
  opportunityId: string,
  sessionUser: CurrentUser | null,
): Promise<MatchPanelDTO> {
  if (!sessionUser || sessionUser.role !== "PWD_USER") {
    return null;
  }

  const consentState = await loadMinimalConsentState(sessionUser.id);
  if (!hasActiveMatchingConsent(consentState)) {
    return { kind: "consent-required" };
  }

  const now = new Date();
  const [profile, candidate] = await Promise.all([
    loadPrivateMatchProfile(sessionUser, now),
    loadOpportunityMatchCandidate(opportunityId, now),
  ]);
  if (!profile || !candidate) {
    return null;
  }

  const outcome = evaluateOpportunityMatch(profile, candidate, now);
  if (!outcome.eligibleForRanking || !outcome.explanation) {
    return { kind: "excluded", reasons: outcome.excludedReasons };
  }
  return { kind: "match", explanation: outcome.explanation };
}

