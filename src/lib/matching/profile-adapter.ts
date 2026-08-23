import "server-only";

import { db } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth/active-user";
import type { PrivateMatchProfile } from "@/lib/matching/types";

/**
 * Server-only adapter from the private UserProfile to the matcher input.
 *
 * Privacy rules enforced here:
 * - The MINIMAL consent state is loaded first; callers must verify active
 *   matching consent BEFORE invoking `loadPrivateMatchProfile`, which is the
 *   only function that touches disability, support-needs, accessibility, or
 *   birth-date data for matching.
 * - The adapter never logs and never caches; results are computed per request
 *   and returned to the caller only.
 */

export type MinimalConsentState = {
  consentToMatching: boolean;
  consentRevokedAt: Date | null;
};

/** Step 3 of the required order: load ONLY the minimal consent state. */
export async function loadMinimalConsentState(
  userId: string,
): Promise<MinimalConsentState | null> {
  return db.userProfile.findUnique({
    where: { userId },
    select: { consentToMatching: true, consentRevokedAt: true },
  });
}

/** Step 4 of the required order: plain, greppable consent predicate. */
export function hasActiveMatchingConsent(
  state: MinimalConsentState | null,
): boolean {
  return !!state && state.consentToMatching === true && !state.consentRevokedAt;
}

function fullYearsSince(dateOfBirth: Date, now: Date): number {
  let years = now.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < dateOfBirth.getUTCMonth() ||
    (now.getUTCMonth() === dateOfBirth.getUTCMonth() &&
      now.getUTCDate() < dateOfBirth.getUTCDate());
  if (beforeBirthday) {
    years -= 1;
  }
  return years;
}

/**
 * Step 5 of the required order. Callers MUST already have:
 * authenticated the user, verified exact PWD_USER role, loaded the minimal
 * consent state, and confirmed active matching consent.
 */
export async function loadPrivateMatchProfile(
  user: CurrentUser,
  now: Date,
): Promise<PrivateMatchProfile | null> {
  const profile = await db.userProfile.findUnique({
    where: { userId: user.id },
    include: {
      needs: true,
      disabilities: true,
      skills: true,
      accessibility: true,
      preferredLocations: true,
      opportunityTypes: true,
    },
  });

  if (!profile) {
    return null;
  }

  return {
    userId: user.id,
    matchingConsent: true,
    needs: profile.needs.map((need) => need.category),
    location: profile.district ?? profile.division ?? undefined,
    disabilityContext: profile.disabilities.map((entry) => entry.category),
    education: profile.educationLevel ?? undefined,
    skills: profile.skills.map((entry) => entry.skill),
    accessibilityPreferences: profile.accessibility.map((entry) => entry.category),
    preferredDeliveryMethod: profile.preferredDeliveryMode ?? undefined,
    ageYears:
      profile.dateOfBirth ? fullYearsSince(profile.dateOfBirth, now) : undefined,
    gender: profile.gender ?? undefined,
    interestedOpportunityTypes: profile.opportunityTypes.map((entry) => entry.type),
    willingToRelocate: profile.willingnessToRelocate ?? undefined,
  };
}
