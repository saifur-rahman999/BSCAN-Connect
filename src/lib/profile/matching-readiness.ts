import { UserProfile, ProfileNeed, ProfileSkill, ProfileOpportunityType, AccessibilityPreference, ProfilePreferredLocation } from "@/generated/prisma/client";

type ProfileWithRelations = UserProfile & {
  needs: ProfileNeed[];
  skills: ProfileSkill[];
  opportunityTypes: ProfileOpportunityType[];
  accessibility: AccessibilityPreference[];
  preferredLocations: ProfilePreferredLocation[];
};

export function calculateMatchingReadiness(profile: ProfileWithRelations | null) {
  const sections = [
    {
      id: "location",
      name: "Location Preferences",
      isPrepared: !!profile && (!!profile.division || !!profile.district || profile.preferredLocations.length > 0)
    },
    {
      id: "support",
      name: "Support Needs",
      isPrepared: !!profile && profile.needs.length > 0
    },
    {
      id: "education",
      name: "Education & Skills",
      isPrepared: !!profile && (!!profile.educationLevel || profile.skills.length > 0)
    },
    {
      id: "opportunities",
      name: "Opportunity Preferences",
      isPrepared: !!profile && profile.opportunityTypes.length > 0
    },
    {
      id: "accessibility",
      name: "Accessibility Preferences",
      isPrepared: !!profile && profile.accessibility.length > 0
    }
  ];

  const preparedCount = sections.filter(s => s.isPrepared).length;
  const totalCount = sections.length;
  
  const preparedSections = sections.filter(s => s.isPrepared).map(s => s.name);
  const missingSections = sections.filter(s => !s.isPrepared).map(s => s.name);

  return {
    preparedCount,
    totalCount,
    sections,
    preparedSections,
    missingSections,
    explanation: `${preparedCount} of ${totalCount} optional matching-information sections are prepared.`
  };
}
