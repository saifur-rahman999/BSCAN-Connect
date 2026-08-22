import { z } from "zod";

const nullishString = z.string().trim().nullable().optional().transform(val => val === "" ? null : val);

// Bangladesh phone regex: +8801[3-9] followed by 8 digits. Optional +88 or 88 prefix.
const phoneRegex = /^(?:\+88|88)?(01[3-9]\d{8})$/;

export const phoneSchema = z.string().trim().nullable().optional()
  .transform(val => val ? val.replace(/[\s-]/g, '') : null)
  .transform(val => val === "" ? null : val)
  .refine(val => val === null || phoneRegex.test(val), {
    message: "Invalid Bangladesh phone number",
  })
  .transform(val => {
    if (val === null) return null;
    const match = val.match(phoneRegex);
    return match ? `+88${match[1]}` : val;
  });

export const baseProfileSchema = z.object({
  updatedAt: z.string().trim().refine(val => {
    if (val === "NEW_PROFILE") return true;
    return z.string().datetime({ offset: true }).safeParse(val).success;
  }, "Concurrency token must be NEW_PROFILE or a valid ISO timestamp"),
});

export const personalInfoSchema = baseProfileSchema.extend({
  displayName: z.string().trim().min(1, "Display name is required").max(100, "Display name is too long"),
  phone: phoneSchema,
  preferredLanguage: z.string().trim().min(2).max(10).default("en"),
  preferredContactMethod: nullishString,
}).strict();

export const normalizeLocationStr = (str?: string | null) => 
  str ? str.trim().replace(/\s+/g, ' ').toLowerCase().normalize("NFC") : "";

export const locationSchema = baseProfileSchema.extend({
  division: nullishString,
  district: nullishString,
  upazila: nullishString,
  preferredDeliveryMode: z.enum(["IN_PERSON", "REMOTE", "HYBRID", "NOT_SPECIFIED"]).nullable().optional(),
  preferredLocations: z.array(z.object({
    purpose: z.enum(["SERVICE", "OPPORTUNITY", "BOTH"]).default("BOTH"),
    division: nullishString,
    district: nullishString,
    upazila: nullishString,
  }).strict()).max(5, "Maximum 5 preferred locations allowed").optional().default([]),
}).strict().superRefine((data, ctx) => {
  const keys = new Set<string>();
  data.preferredLocations.forEach((loc, index) => {
    const key = `${loc.purpose}|${normalizeLocationStr(loc.division)}|${normalizeLocationStr(loc.district)}|${normalizeLocationStr(loc.upazila)}`;
    if (keys.has(key)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Duplicate preferred location",
        path: ["preferredLocations", index],
      });
    }
    keys.add(key);
  });
});

export const disabilitySchema = baseProfileSchema.extend({
  disabilities: z.array(z.object({
    category: z.string().trim().min(1).max(50),
    selfDescription: z.string().trim().max(500).nullable().optional(),
  }).strict()).max(10, "Maximum 10 disability categories allowed").optional().default([]),
}).strict();

export const supportNeedsSchema = baseProfileSchema.extend({
  needs: z.array(z.object({
    category: z.string().trim().min(1).max(50),
    detail: z.string().trim().max(500).nullable().optional(),
    priority: z.number().int().min(1).max(10).default(1),
  }).strict()).max(20, "Maximum 20 support needs allowed").optional().default([]),
}).strict();

export const educationSkillsSchema = baseProfileSchema.extend({
  educationLevel: nullishString,
  skills: z.array(z.object({
    skill: z.string().trim().min(1).max(100),
    proficiency: nullishString,
  }).strict()).max(30, "Maximum 30 skills allowed").optional().default([]),
}).strict();

export const opportunitiesSchema = baseProfileSchema.extend({
  opportunityTypes: z.array(z.enum(["EMPLOYMENT", "EDUCATION", "TRAINING", "SCHOLARSHIP"]))
    .max(4).optional().default([]),
  willingnessToRelocate: z.enum(["YES", "NO", "UNSPECIFIED"]).nullable().optional().transform(val => {
    if (val === "YES") return true;
    if (val === "NO") return false;
    return null;
  }),
  generalAvailability: z.string().trim().max(200).nullable().optional(),
}).strict();

export const accessibilitySchema = baseProfileSchema.extend({
  preferences: z.array(z.object({
    category: z.string().trim().min(1).max(50),
    description: z.string().trim().max(500).nullable().optional(),
    isRequired: z.boolean().default(false),
  }).strict()).max(20, "Maximum 20 accessibility preferences allowed").optional().default([]),
}).strict();

export const notificationsSchema = z.object({
  updatedAt: z.string().trim().refine(val => {
    if (val === "NEW_NOTIFICATION_PREFERENCES") return true;
    return z.string().datetime({ offset: true }).safeParse(val).success;
  }, "Concurrency token must be NEW_NOTIFICATION_PREFERENCES or a valid ISO timestamp"),
  inAppEnabled: z.boolean().default(true),
  emailEnabled: z.boolean().default(false),
  smsEnabled: z.boolean().default(false),
  referralUpdates: z.boolean().default(true),
  applicationUpdates: z.boolean().default(true),
  potentialMatches: z.boolean().default(true),
  opportunityDeadlines: z.boolean().default(true),
}).strict();

export const privacySchema = baseProfileSchema.extend({
  consentToMatching: z.boolean().default(false),
}).strict();

