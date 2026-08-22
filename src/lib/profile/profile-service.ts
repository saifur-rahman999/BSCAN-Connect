import "server-only";

import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth/authorization";
import type { z } from "zod";
import * as schemas from "./profile-schemas";
import { Prisma } from "@/generated/prisma/client";

export class ProfileValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProfileValidationError";
  }
}

export class ConcurrencyError extends Error {
  constructor(message = "Profile was changed since you loaded the form. Please refresh and try again.") {
    super(message);
    this.name = "ConcurrencyError";
  }
}

export async function getAuthorizedProfile() {
  const user = await requireRole("PWD_USER");
  const profile = await db.userProfile.findUnique({
    where: { userId: user.id },
    include: {
      needs: true,
      skills: true,
      disabilities: true,
      accessibility: true,
      preferredLocations: true,
      opportunityTypes: true,
    }
  });
  
  return { user, profile };
}

export async function updatePersonalInfo(data: z.infer<typeof schemas.personalInfoSchema>) {
  const parsed = schemas.personalInfoSchema.parse(data);
  const user = await requireRole("PWD_USER");
  
  return await db.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { displayName: parsed.displayName }
    });
    
    let updatedProfile;
    if (parsed.updatedAt === "NEW_PROFILE") {
      try {
        updatedProfile = await tx.userProfile.create({
          data: {
            userId: user.id,
            phone: parsed.phone,
            preferredLanguage: parsed.preferredLanguage,
            preferredContactMethod: parsed.preferredContactMethod,
          }
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          throw new ConcurrencyError();
        }
        throw error;
      }
    } else {
      const { count } = await tx.userProfile.updateMany({
        where: { userId: user.id, updatedAt: new Date(parsed.updatedAt) },
        data: {
          phone: parsed.phone,
          preferredLanguage: parsed.preferredLanguage,
          preferredContactMethod: parsed.preferredContactMethod,
          updatedAt: new Date(),
        }
      });
      if (count === 0) throw new ConcurrencyError();
      updatedProfile = await tx.userProfile.findUniqueOrThrow({ where: { userId: user.id } });
    }

    // Phone cleanup: If phone is cleared or made unusable, disable SMS automatically
    const phoneRegex = /^(?:\+88|88)?(01[3-9]\d{8})$/;
    const hasUsablePhone = updatedProfile.phone && phoneRegex.test(updatedProfile.phone);
    
    if (!hasUsablePhone) {
      const prefs = await tx.notificationPreference.findUnique({ where: { userId: user.id } });
      if (prefs?.smsEnabled) {
        await tx.notificationPreference.update({
          where: { userId: user.id },
          data: { smsEnabled: false }
        });
        await tx.auditLog.create({
          data: {
            actorId: user.id,
            action: "UPDATE",
            entityType: "NOTIFICATION_PREFERENCE",
            entityId: prefs.id,
            summary: "SMS notifications automatically disabled because usable phone number was removed",
          }
        });
      }
    }

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "UPDATE",
        entityType: "USER_PROFILE",
        entityId: updatedProfile.id,
        summary: "Personal information updated",
      }
    });
    
    return updatedProfile;
  });
}

export async function updateLocationInfo(data: z.infer<typeof schemas.locationSchema>) {
  const parsed = schemas.locationSchema.parse(data);
  const user = await requireRole("PWD_USER");
  
  const mapLocations = (locs: typeof parsed.preferredLocations) => locs.map(l => ({
    key: `${l.purpose}|${schemas.normalizeLocationStr(l.division)}|${schemas.normalizeLocationStr(l.district)}|${schemas.normalizeLocationStr(l.upazila)}`,
    purpose: l.purpose,
    division: l.division,
    district: l.district,
    upazila: l.upazila,
  }));

  return await db.$transaction(async (tx) => {
    let updatedProfile;
    if (parsed.updatedAt === "NEW_PROFILE") {
      try {
        updatedProfile = await tx.userProfile.create({
          data: {
            userId: user.id,
            division: parsed.division,
            district: parsed.district,
            upazila: parsed.upazila,
            preferredDeliveryMode: parsed.preferredDeliveryMode,
            preferredLocations: {
              create: mapLocations(parsed.preferredLocations)
            }
          }
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          if ((error.meta?.target as string[])?.includes("userId")) {
            throw new ConcurrencyError();
          }
          throw new ProfileValidationError("Duplicate preferred location detected");
        }
        throw error;
      }
    } else {
      const { count } = await tx.userProfile.updateMany({
        where: { userId: user.id, updatedAt: new Date(parsed.updatedAt) },
        data: {
          division: parsed.division,
          district: parsed.district,
          upazila: parsed.upazila,
          preferredDeliveryMode: parsed.preferredDeliveryMode,
          updatedAt: new Date(),
        }
      });
      if (count === 0) throw new ConcurrencyError();
      
      try {
        updatedProfile = await tx.userProfile.update({
          where: { userId: user.id },
          data: {
            preferredLocations: {
              deleteMany: {},
              create: mapLocations(parsed.preferredLocations)
            }
          }
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          throw new ProfileValidationError("Duplicate preferred location detected");
        }
        throw error;
      }
    }

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "UPDATE",
        entityType: "USER_PROFILE",
        entityId: updatedProfile.id,
        summary: "Location and delivery preferences updated",
      }
    });
    
    return updatedProfile;
  });
}

export async function updateDisabilityInfo(data: z.infer<typeof schemas.disabilitySchema>) {
  const parsed = schemas.disabilitySchema.parse(data);
  const user = await requireRole("PWD_USER");
  
  return await db.$transaction(async (tx) => {
    let updatedProfile;
    if (parsed.updatedAt === "NEW_PROFILE") {
      try {
        updatedProfile = await tx.userProfile.create({
          data: {
            userId: user.id,
            disabilities: {
              create: parsed.disabilities.map(d => ({
                category: d.category,
                selfDescription: d.selfDescription
              }))
            }
          }
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          throw new ConcurrencyError();
        }
        throw error;
      }
    } else {
      const { count } = await tx.userProfile.updateMany({
        where: { userId: user.id, updatedAt: new Date(parsed.updatedAt) },
        data: {
          updatedAt: new Date(),
        }
      });
      if (count === 0) throw new ConcurrencyError();
      
      updatedProfile = await tx.userProfile.update({
        where: { userId: user.id },
        data: {
          disabilities: {
            deleteMany: {},
            create: parsed.disabilities.map(d => ({
              category: d.category,
              selfDescription: d.selfDescription
            }))
          }
        }
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "UPDATE",
        entityType: "USER_PROFILE",
        entityId: updatedProfile.id,
        summary: "Disability information updated",
      }
    });
    
    return updatedProfile;
  });
}

export async function updateSupportNeeds(data: z.infer<typeof schemas.supportNeedsSchema>) {
  const parsed = schemas.supportNeedsSchema.parse(data);
  const user = await requireRole("PWD_USER");
  
  return await db.$transaction(async (tx) => {
    let updatedProfile;
    if (parsed.updatedAt === "NEW_PROFILE") {
      try {
        updatedProfile = await tx.userProfile.create({
          data: {
            userId: user.id,
            needs: {
              create: parsed.needs.map(n => ({
                category: n.category,
                detail: n.detail,
                priority: n.priority,
              }))
            }
          }
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          throw new ConcurrencyError();
        }
        throw error;
      }
    } else {
      const { count } = await tx.userProfile.updateMany({
        where: { userId: user.id, updatedAt: new Date(parsed.updatedAt) },
        data: { updatedAt: new Date() }
      });
      if (count === 0) throw new ConcurrencyError();
      
      updatedProfile = await tx.userProfile.update({
        where: { userId: user.id },
        data: {
          needs: {
            deleteMany: {},
            create: parsed.needs.map(n => ({
              category: n.category,
              detail: n.detail,
              priority: n.priority,
            }))
          }
        }
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "UPDATE",
        entityType: "USER_PROFILE",
        entityId: updatedProfile.id,
        summary: "Support needs updated",
      }
    });
    
    return updatedProfile;
  });
}

export async function updateEducationSkills(data: z.infer<typeof schemas.educationSkillsSchema>) {
  const parsed = schemas.educationSkillsSchema.parse(data);
  const user = await requireRole("PWD_USER");
  
  return await db.$transaction(async (tx) => {
    let updatedProfile;
    if (parsed.updatedAt === "NEW_PROFILE") {
      try {
        updatedProfile = await tx.userProfile.create({
          data: {
            userId: user.id,
            educationLevel: parsed.educationLevel,
            skills: {
              create: parsed.skills.map(s => ({
                skill: s.skill,
                proficiency: s.proficiency,
              }))
            }
          }
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          throw new ConcurrencyError();
        }
        throw error;
      }
    } else {
      const { count } = await tx.userProfile.updateMany({
        where: { userId: user.id, updatedAt: new Date(parsed.updatedAt) },
        data: {
          educationLevel: parsed.educationLevel,
          updatedAt: new Date(),
        }
      });
      if (count === 0) throw new ConcurrencyError();
      
      updatedProfile = await tx.userProfile.update({
        where: { userId: user.id },
        data: {
          skills: {
            deleteMany: {},
            create: parsed.skills.map(s => ({
              skill: s.skill,
              proficiency: s.proficiency,
            }))
          }
        }
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "UPDATE",
        entityType: "USER_PROFILE",
        entityId: updatedProfile.id,
        summary: "Education and skills updated",
      }
    });
    
    return updatedProfile;
  });
}

export async function updateOpportunityPreferences(data: z.infer<typeof schemas.opportunitiesSchema>) {
  const parsed = schemas.opportunitiesSchema.parse(data);
  const user = await requireRole("PWD_USER");
  
  return await db.$transaction(async (tx) => {
    let updatedProfile;
    if (parsed.updatedAt === "NEW_PROFILE") {
      try {
        updatedProfile = await tx.userProfile.create({
          data: {
            userId: user.id,
            willingnessToRelocate: parsed.willingnessToRelocate,
            generalAvailability: parsed.generalAvailability,
            opportunityTypes: {
              create: parsed.opportunityTypes.map(t => ({ type: t }))
            }
          }
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          throw new ConcurrencyError();
        }
        throw error;
      }
    } else {
      const { count } = await tx.userProfile.updateMany({
        where: { userId: user.id, updatedAt: new Date(parsed.updatedAt) },
        data: {
          willingnessToRelocate: parsed.willingnessToRelocate,
          generalAvailability: parsed.generalAvailability,
          updatedAt: new Date(),
        }
      });
      if (count === 0) throw new ConcurrencyError();
      
      updatedProfile = await tx.userProfile.update({
        where: { userId: user.id },
        data: {
          opportunityTypes: {
            deleteMany: {},
            create: parsed.opportunityTypes.map(t => ({ type: t }))
          }
        }
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "UPDATE",
        entityType: "USER_PROFILE",
        entityId: updatedProfile.id,
        summary: "Opportunity preferences updated",
      }
    });
    
    return updatedProfile;
  });
}

export async function updateAccessibilityPreferences(data: z.infer<typeof schemas.accessibilitySchema>) {
  const parsed = schemas.accessibilitySchema.parse(data);
  const user = await requireRole("PWD_USER");
  
  return await db.$transaction(async (tx) => {
    let updatedProfile;
    if (parsed.updatedAt === "NEW_PROFILE") {
      try {
        updatedProfile = await tx.userProfile.create({
          data: {
            userId: user.id,
            accessibility: {
              create: parsed.preferences.map(p => ({
                category: p.category,
                description: p.description,
                isRequired: p.isRequired,
              }))
            }
          }
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          throw new ConcurrencyError();
        }
        throw error;
      }
    } else {
      const { count } = await tx.userProfile.updateMany({
        where: { userId: user.id, updatedAt: new Date(parsed.updatedAt) },
        data: { updatedAt: new Date() }
      });
      if (count === 0) throw new ConcurrencyError();
      
      updatedProfile = await tx.userProfile.update({
        where: { userId: user.id },
        data: {
          accessibility: {
            deleteMany: {},
            create: parsed.preferences.map(p => ({
              category: p.category,
              description: p.description,
              isRequired: p.isRequired,
            }))
          }
        }
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "UPDATE",
        entityType: "USER_PROFILE",
        entityId: updatedProfile.id,
        summary: "Accessibility preferences updated",
      }
    });
    
    return updatedProfile;
  });
}

export async function updateNotificationPreferences(data: z.infer<typeof schemas.notificationsSchema>) {
  const parsed = schemas.notificationsSchema.parse(data);
  const user = await requireRole("PWD_USER");
  
  return await db.$transaction(async (tx) => {
    if (parsed.smsEnabled) {
      const profile = await tx.userProfile.findUnique({ where: { userId: user.id } });
      const phoneRegex = /^(?:\+88|88)?(01[3-9]\d{8})$/;
      if (!profile?.phone || !phoneRegex.test(profile.phone)) {
        throw new ProfileValidationError("SMS notifications require a valid, normalized Bangladesh phone number in your personal information.");
      }
    }
    
    let updatedPrefs;
    if (parsed.updatedAt === "NEW_NOTIFICATION_PREFERENCES") {
      try {
        updatedPrefs = await tx.notificationPreference.create({
          data: {
            userId: user.id,
            inAppEnabled: parsed.inAppEnabled,
            emailEnabled: parsed.emailEnabled,
            smsEnabled: parsed.smsEnabled,
            referralUpdates: parsed.referralUpdates,
            applicationUpdates: parsed.applicationUpdates,
            potentialMatches: parsed.potentialMatches,
            opportunityDeadlines: parsed.opportunityDeadlines,
          }
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          throw new ConcurrencyError();
        }
        throw error;
      }
    } else {
      const { count } = await tx.notificationPreference.updateMany({
        where: { userId: user.id, updatedAt: new Date(parsed.updatedAt) },
        data: {
          inAppEnabled: parsed.inAppEnabled,
          emailEnabled: parsed.emailEnabled,
          smsEnabled: parsed.smsEnabled,
          referralUpdates: parsed.referralUpdates,
          applicationUpdates: parsed.applicationUpdates,
          potentialMatches: parsed.potentialMatches,
          opportunityDeadlines: parsed.opportunityDeadlines,
          updatedAt: new Date(),
        }
      });
      if (count === 0) throw new ConcurrencyError();
      updatedPrefs = await tx.notificationPreference.findUniqueOrThrow({ where: { userId: user.id } });
    }

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "UPDATE",
        entityType: "NOTIFICATION_PREFERENCE",
        entityId: updatedPrefs.id,
        summary: "Notification preferences updated",
      }
    });
    
    return updatedPrefs;
  });
}

export async function updateMatchingConsent(data: z.infer<typeof schemas.privacySchema>) {
  const parsed = schemas.privacySchema.parse(data);
  const user = await requireRole("PWD_USER");
  const now = new Date();
  
  return await db.$transaction(async (tx) => {
    let updatedProfile;
    if (parsed.updatedAt === "NEW_PROFILE") {
      try {
        updatedProfile = await tx.userProfile.create({
          data: {
            userId: user.id,
            consentToMatching: parsed.consentToMatching,
            consentRecordedAt: parsed.consentToMatching ? now : null,
            consentVersion: parsed.consentToMatching ? "phase-1b-v1" : null,
          }
        });
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
          throw new ConcurrencyError();
        }
        throw error;
      }
      
      if (parsed.consentToMatching) {
        await tx.auditLog.create({
          data: {
            actorId: user.id,
            action: "STATUS_CHANGE",
            entityType: "USER_PROFILE",
            entityId: updatedProfile.id,
            summary: "Matching consent granted",
          }
        });
      }
    } else {
      const currentProfile = await tx.userProfile.findUniqueOrThrow({ where: { userId: user.id }});
      const willEnable = parsed.consentToMatching && !currentProfile.consentToMatching;
      const willDisable = !parsed.consentToMatching && currentProfile.consentToMatching;
      
      const consentRecordedAt = willEnable ? now : (currentProfile.consentRecordedAt || null);
      const consentRevokedAt = willDisable ? now : (willEnable ? null : currentProfile.consentRevokedAt);
      const consentVersion = parsed.consentToMatching ? "phase-1b-v1" : (currentProfile.consentVersion || null);
      
      const { count } = await tx.userProfile.updateMany({
        where: { userId: user.id, updatedAt: new Date(parsed.updatedAt) },
        data: {
          consentToMatching: parsed.consentToMatching,
          consentRecordedAt,
          consentRevokedAt,
          consentVersion,
          updatedAt: new Date(),
        }
      });
      if (count === 0) throw new ConcurrencyError();
      updatedProfile = await tx.userProfile.findUniqueOrThrow({ where: { userId: user.id }});
      
      if (willEnable || willDisable) {
        await tx.auditLog.create({
          data: {
            actorId: user.id,
            action: "STATUS_CHANGE",
            entityType: "USER_PROFILE",
            entityId: updatedProfile.id,
            summary: willEnable ? "Matching consent granted" : "Matching consent revoked",
          }
        });
      }
    }
    
    return updatedProfile;
  });
}
