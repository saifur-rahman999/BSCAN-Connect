import "server-only";

import type { 
  UserProfile, 
  ProfileNeed, 
  ProfileSkill, 
  UserDisability, 
  AccessibilityPreference, 
  ProfilePreferredLocation,
  ProfileOpportunityType,
  NotificationPreference,
  DeliveryMode,
  OpportunityType,
  LocationPurpose,
} from "@/generated/prisma/client";

export type BaseProfileDTO = {
  updatedAt: string;
};

export type PersonalInfoDTO = BaseProfileDTO & {
  displayName: string;
  phone: string | null;
  preferredLanguage: string;
  preferredContactMethod: string | null;
};

export type LocationInfoDTO = BaseProfileDTO & {
  division: string | null;
  district: string | null;
  upazila: string | null;
  preferredDeliveryMode: DeliveryMode | null;
  preferredLocations: {
    purpose: LocationPurpose;
    division: string | null;
    district: string | null;
    upazila: string | null;
  }[];
};

export type DisabilityInfoDTO = BaseProfileDTO & {
  disabilities: {
    category: string;
    selfDescription: string | null;
  }[];
};

export type SupportNeedsDTO = BaseProfileDTO & {
  needs: {
    category: string;
    detail: string | null;
    priority: number;
  }[];
};

export type EducationSkillsDTO = BaseProfileDTO & {
  educationLevel: string | null;
  skills: {
    skill: string;
    proficiency: string | null;
  }[];
};

export type OpportunitiesDTO = BaseProfileDTO & {
  opportunityTypes: OpportunityType[];
  willingnessToRelocate: "YES" | "NO" | "UNSPECIFIED" | null;
  generalAvailability: string | null;
};

export type AccessibilityDTO = BaseProfileDTO & {
  preferences: {
    category: string;
    description: string | null;
    isRequired: boolean;
  }[];
};

export type NotificationsDTO = BaseProfileDTO & {
  inAppEnabled: boolean;
  emailEnabled: boolean;
  smsEnabled: boolean;
  referralUpdates: boolean;
  applicationUpdates: boolean;
  potentialMatches: boolean;
  opportunityDeadlines: boolean;
};

export type PrivacyDTO = BaseProfileDTO & {
  consentToMatching: boolean;
  consentRecordedAt: string | null;
  consentRevokedAt: string | null;
  consentVersion: string | null;
};

export function toPersonalInfoDTO(user: { displayName: string }, profile: UserProfile | null): PersonalInfoDTO {
  return {
    updatedAt: profile?.updatedAt.toISOString() || "NEW_PROFILE",
    displayName: user.displayName,
    phone: profile?.phone || null,
    preferredLanguage: profile?.preferredLanguage || "en",
    preferredContactMethod: profile?.preferredContactMethod || null,
  };
}

export function toLocationInfoDTO(profile: (UserProfile & { preferredLocations: ProfilePreferredLocation[] }) | null): LocationInfoDTO {
  return {
    updatedAt: profile?.updatedAt.toISOString() || "NEW_PROFILE",
    division: profile?.division || null,
    district: profile?.district || null,
    upazila: profile?.upazila || null,
    preferredDeliveryMode: profile?.preferredDeliveryMode || null,
    preferredLocations: profile?.preferredLocations.map(l => ({
      purpose: l.purpose,
      division: l.division,
      district: l.district,
      upazila: l.upazila,
    })) || [],
  };
}

export function toDisabilityInfoDTO(profile: (UserProfile & { disabilities: UserDisability[] }) | null): DisabilityInfoDTO {
  return {
    updatedAt: profile?.updatedAt.toISOString() || "NEW_PROFILE",
    disabilities: profile?.disabilities.map(d => ({
      category: d.category,
      selfDescription: d.selfDescription,
    })) || [],
  };
}

export function toSupportNeedsDTO(profile: (UserProfile & { needs: ProfileNeed[] }) | null): SupportNeedsDTO {
  return {
    updatedAt: profile?.updatedAt.toISOString() || "NEW_PROFILE",
    needs: profile?.needs.map(n => ({
      category: n.category,
      detail: n.detail,
      priority: n.priority,
    })) || [],
  };
}

export function toEducationSkillsDTO(profile: (UserProfile & { skills: ProfileSkill[] }) | null): EducationSkillsDTO {
  return {
    updatedAt: profile?.updatedAt.toISOString() || "NEW_PROFILE",
    educationLevel: profile?.educationLevel || null,
    skills: profile?.skills.map(s => ({
      skill: s.skill,
      proficiency: s.proficiency,
    })) || [],
  };
}

export function toOpportunitiesDTO(profile: (UserProfile & { opportunityTypes: ProfileOpportunityType[] }) | null): OpportunitiesDTO {
  let willingnessToRelocate: "YES" | "NO" | "UNSPECIFIED" | null = null;
  if (profile) {
    if (profile.willingnessToRelocate === true) willingnessToRelocate = "YES";
    else if (profile.willingnessToRelocate === false) willingnessToRelocate = "NO";
    else willingnessToRelocate = "UNSPECIFIED";
  }

  return {
    updatedAt: profile?.updatedAt.toISOString() || "NEW_PROFILE",
    opportunityTypes: profile?.opportunityTypes.map(t => t.type) || [],
    willingnessToRelocate,
    generalAvailability: profile?.generalAvailability || null,
  };
}

export function toAccessibilityDTO(profile: (UserProfile & { accessibility: AccessibilityPreference[] }) | null): AccessibilityDTO {
  return {
    updatedAt: profile?.updatedAt.toISOString() || "NEW_PROFILE",
    preferences: profile?.accessibility.map(p => ({
      category: p.category,
      description: p.description,
      isRequired: p.isRequired,
    })) || [],
  };
}

export function toNotificationsDTO(prefs: NotificationPreference | null): NotificationsDTO {
  return {
    updatedAt: prefs?.updatedAt.toISOString() || "NEW_NOTIFICATION_PREFERENCES",
    inAppEnabled: prefs?.inAppEnabled ?? true,
    emailEnabled: prefs?.emailEnabled ?? false,
    smsEnabled: prefs?.smsEnabled ?? false,
    referralUpdates: prefs?.referralUpdates ?? true,
    applicationUpdates: prefs?.applicationUpdates ?? true,
    potentialMatches: prefs?.potentialMatches ?? true,
    opportunityDeadlines: prefs?.opportunityDeadlines ?? true,
  };
}

export function toPrivacyDTO(profile: UserProfile | null): PrivacyDTO {
  return {
    updatedAt: profile?.updatedAt.toISOString() || "NEW_PROFILE",
    consentToMatching: profile?.consentToMatching || false,
    consentRecordedAt: profile?.consentRecordedAt?.toISOString() || null,
    consentRevokedAt: profile?.consentRevokedAt?.toISOString() || null,
    consentVersion: profile?.consentVersion || null,
  };
}
