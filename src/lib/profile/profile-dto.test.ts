import { describe, it, expect } from "vitest";
import * as projections from "./profile-projections";
import type { 
  UserProfile, 
  NotificationPreference,
  ProfilePreferredLocation,
  UserDisability,
  ProfileNeed,
  ProfileSkill,
  ProfileOpportunityType,
  AccessibilityPreference
} from "@/generated/prisma/client";

describe("Profile DTO Projections", () => {
  const date = new Date();
  
  const mockProfile: UserProfile = {
    id: "internal-profile-id",
    userId: "internal-user-id",
    phone: "+8801712345678",
    preferredLanguage: "en",
    preferredContactMethod: "EMAIL",
    createdAt: date,
    updatedAt: date,
    consentToMatching: false,
    consentVersion: null,
    consentRecordedAt: date,
    consentRevokedAt: null,
    dateOfBirth: null,
    gender: null,
    division: "Dhaka",
    district: null,
    upazila: null,
    educationLevel: null,
    preferredDeliveryMode: null,
    willingnessToRelocate: null,
    generalAvailability: null,
  };

  const runNegativeAssertions = (dto: unknown) => {
    expect(dto).not.toHaveProperty("id");
    expect(dto).not.toHaveProperty("userId");
    expect(dto).not.toHaveProperty("createdAt");
    expect(dto).not.toHaveProperty("profileId");
    expect(dto).not.toHaveProperty("dateOfBirth");
  };

  it("removes internal fields from PersonalInfoDTO", () => {
    const dto = projections.toPersonalInfoDTO({ displayName: "Test" }, mockProfile);
    runNegativeAssertions(dto);
    expect(dto.updatedAt).toBe(date.toISOString());
    expect(dto.phone).toBe("+8801712345678");
  });

  it("removes internal fields from LocationInfoDTO", () => {
    const p: UserProfile & { preferredLocations: ProfilePreferredLocation[] } = { 
      ...mockProfile, 
      preferredLocations: [{ id: "loc-id", profileId: "internal-profile-id", createdAt: date, updatedAt: date, key: "x", purpose: "BOTH", division: "D", district: null, upazila: null }] 
    };
    const dto = projections.toLocationInfoDTO(p);
    runNegativeAssertions(dto);
    expect(dto.division).toBe("Dhaka");
    expect(dto.preferredLocations[0]).not.toHaveProperty("id");
    expect(dto.preferredLocations[0]).not.toHaveProperty("profileId");
    expect(dto.preferredLocations[0]).not.toHaveProperty("createdAt");
    expect(dto.preferredLocations[0]).not.toHaveProperty("updatedAt");
  });

  it("removes internal fields from DisabilityInfoDTO", () => {
    const p: UserProfile & { disabilities: UserDisability[] } = { 
      ...mockProfile, 
      disabilities: [{ id: "dis-id", profileId: "internal", category: "Vis", selfDescription: null }] 
    };
    const dto = projections.toDisabilityInfoDTO(p);
    runNegativeAssertions(dto);
    expect(dto.disabilities[0]).not.toHaveProperty("id");
    expect(dto.disabilities[0]).not.toHaveProperty("profileId");
  });

  it("removes internal fields from SupportNeedsDTO", () => {
    const p: UserProfile & { needs: ProfileNeed[] } = { 
      ...mockProfile, 
      needs: [{ id: "n-id", profileId: "internal", category: "A", detail: null, priority: 1 }] 
    };
    const dto = projections.toSupportNeedsDTO(p);
    runNegativeAssertions(dto);
    expect(dto.needs[0]).not.toHaveProperty("id");
    expect(dto.needs[0]).not.toHaveProperty("profileId");
  });

  it("removes internal fields from EducationSkillsDTO", () => {
    const p: UserProfile & { skills: ProfileSkill[] } = { 
      ...mockProfile, 
      skills: [{ id: "s-id", profileId: "internal", skill: "JS", proficiency: null }] 
    };
    const dto = projections.toEducationSkillsDTO(p);
    runNegativeAssertions(dto);
    expect(dto.skills[0]).not.toHaveProperty("id");
    expect(dto.skills[0]).not.toHaveProperty("profileId");
  });

  it("removes internal fields from OpportunitiesDTO", () => {
    const p: UserProfile & { opportunityTypes: ProfileOpportunityType[] } = { 
      ...mockProfile, 
      opportunityTypes: [{ id: "o-id", profileId: "internal", type: "EMPLOYMENT" }] 
    };
    const dto = projections.toOpportunitiesDTO(p);
    runNegativeAssertions(dto);
    expect(dto.opportunityTypes.length).toBe(1);
    expect(dto.opportunityTypes[0]).toBe("EMPLOYMENT");
  });

  it("removes internal fields from AccessibilityDTO", () => {
    const p: UserProfile & { accessibility: AccessibilityPreference[] } = { 
      ...mockProfile, 
      accessibility: [{ id: "a-id", profileId: "internal", category: "Screen Reader", description: null, isRequired: true }] 
    };
    const dto = projections.toAccessibilityDTO(p);
    runNegativeAssertions(dto);
    expect(dto.preferences[0]).not.toHaveProperty("id");
    expect(dto.preferences[0]).not.toHaveProperty("profileId");
  });

  it("removes internal fields from PrivacyDTO but retains private UI fields", () => {
    const dto = projections.toPrivacyDTO(mockProfile);
    runNegativeAssertions(dto);
    expect(dto).toHaveProperty("consentRecordedAt");
    expect(dto.consentRecordedAt).toBe(date.toISOString());
  });

  it("removes internal fields from NotificationsDTO", () => {
    const prefs: NotificationPreference = {
      id: "pref-id",
      userId: "u-id",
      inAppEnabled: true,
      emailEnabled: false,
      smsEnabled: false,
      referralUpdates: true,
      applicationUpdates: true,
      potentialMatches: true,
      opportunityDeadlines: true,
      createdAt: date,
      updatedAt: date,
    };
    const dto = projections.toNotificationsDTO(prefs);
    expect(dto).not.toHaveProperty("id");
    expect(dto).not.toHaveProperty("userId");
    expect(dto).not.toHaveProperty("createdAt");
    expect(dto.updatedAt).toBe(date.toISOString());
  });
});
