import { z } from "zod";

import {
  bangladeshDeadlineToInstant,
  bangladeshStartOfDayToInstant,
  DeadlineValidationError,
} from "@/lib/admin/deadline";
import { publicSourceUrlSchema } from "@/lib/validation/publication";

function optionalTrimmed(maxLength: number, label: string) {
  return z
    .string({ error: `${label} must be text.` })
    .trim()
    .max(maxLength, `${label} must contain at most ${maxLength} characters.`)
    .nullable()
    .optional()
    .transform((value) => (typeof value === "string" && value !== "" ? value : null));
}

export function requiredTrimmed(minLength: number, maxLength: number, label: string) {
  return z
    .string({ error: `${label} is required.` })
    .trim()
    .min(minLength, `${label} must contain at least ${minLength} character${minLength === 1 ? "" : "s"}.`)
    .max(maxLength, `${label} must contain at most ${maxLength} characters.`);
}

const emailSchema = z
  .string()
  .trim()
  .max(320, "Email must contain at most 320 characters.")
  .transform((value) => (value === "" ? null : value.toLowerCase()))
  .refine((value) => value === null || z.email().safeParse(value).success, {
    message: "Contact email must be a valid email address.",
  })
  .nullable()
  .optional()
  .transform((value) => value ?? null);

const phoneSchema = z
  .string()
  .trim()
  .max(40, "Phone number must contain at most 40 characters.")
  .nullable()
  .optional()
  .transform((value) => (typeof value === "string" && value !== "" ? value : null));

function dateOnlyField(label: string, converter: (value: string) => Date | null) {
  return z
    .string({ error: `${label} must be a date.` })
    .trim()
    .transform((value, context) => {
      if (value === "") {
        return null;
      }
      try {
        return converter(value);
      } catch (error) {
        if (error instanceof DeadlineValidationError) {
          context.addIssue({ code: "custom", message: error.message });
          return null;
        }
        context.addIssue({ code: "custom", message: `${label} must be a valid calendar date.` });
        return null;
      }
    })
    .nullable();
}

/** Calendar-date inputs are interpreted in Bangladesh local time. */
export const deadlineDateSchema = dateOnlyField("Deadline", bangladeshDeadlineToInstant);
export const startDateOnlySchema = dateOnlyField("Active-from date", bangladeshStartOfDayToInstant);

const instantDateSchema = (label: string) =>
  z
    .string({ error: `${label} must be a date.` })
    .trim()
    .superRefine((value, context) => {
      if (value !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        context.addIssue({ code: "custom", message: `${label} must use the YYYY-MM-DD format.` });
      }
    })
    .transform((value, context) => {
      if (value === "") {
        context.addIssue({ code: "custom", message: `${label} is required.` });
        return new Date(0);
      }
      try {
        const instant = bangladeshStartOfDayToInstant(value);
        if (!instant) throw new DeadlineValidationError("Invalid calendar date.");
        return instant;
      } catch {
        context.addIssue({ code: "custom", message: `${label} must be a valid calendar date.` });
        return new Date(0);
      }
    });

const optionalInstantDateSchema = (label: string) =>
  z
    .string({ error: `${label} must be a date.` })
    .trim()
    .transform((value, context) => {
      if (value === "") {
        return null;
      }
      try {
        const instant = bangladeshStartOfDayToInstant(value);
        if (!instant) throw new DeadlineValidationError("Invalid calendar date.");
        return instant;
      } catch {
        context.addIssue({ code: "custom", message: `${label} must be a valid calendar date.` });
        return null;
      }
    })
    .nullable();

export const optionalPublicUrlSchema = z
  .string()
  .trim()
  .max(2000, "URL must contain at most 2000 characters.")
  .nullable()
  .optional()
  .transform((value) => (typeof value === "string" && value !== "" ? value : null))
  .superRefine((value, context) => {
    if (value === null) {
      return;
    }
    const result = publicSourceUrlSchema.safeParse(value);
    if (!result.success) {
      for (const issue of result.error.issues) {
        context.addIssue({ code: "custom", message: issue.message });
      }
    }
  });

export const concurrencyTokenField = z.object({
  updatedAt: z.string().trim().min(1, "The concurrency token is missing."),
});

const locationFields = {
  division: optionalTrimmed(100, "Division"),
  district: optionalTrimmed(100, "District"),
  upazila: optionalTrimmed(100, "Upazila"),
};

const contactInput = z
  .object({
    name: requiredTrimmed(1, 150, "Contact name"),
    roleTitle: optionalTrimmed(150, "Contact role or title"),
    email: emailSchema,
    phone: phoneSchema,
    isPublic: z.boolean(),
  })
  .strict();

export const contactsArraySchema = z
  .array(contactInput)
  .max(5, "An organization may list at most 5 contacts.")
  .default([])
  .superRefine((contacts, context) => {
    const seen = new Set<string>();
    contacts.forEach((contact, index) => {
      const key = [contact.name, contact.roleTitle ?? "", contact.email ?? "", contact.phone ?? "", contact.isPublic].join(
        "\u0000",
      );
      if (seen.has(key)) {
        context.addIssue({
          code: "custom",
          path: ["contacts", index],
          message: "Duplicate contact entries are not allowed.",
        });
      }
      seen.add(key);
    });
  });

// ---------------------------------------------------------------------------
// Organization
// ---------------------------------------------------------------------------

export const organizationCreateSchema = z
  .object({
    name: requiredTrimmed(2, 200, "Organization name"),
    description: requiredTrimmed(10, 5000, "Description"),
    websiteUrl: optionalPublicUrlSchema,
    organizationType: optionalTrimmed(100, "Organization type"),
    serviceAreaSummary: optionalTrimmed(500, "Service area summary"),
    accessibilitySummary: optionalTrimmed(1500, "Accessibility summary"),
    ...locationFields,
    contacts: contactsArraySchema,
  })
  .strict();

export const organizationUpdateSchema = z
  .object({
    updatedAt: z
      .string()
      .trim()
      .min(1)
      .refine((value) => z.string().datetime({ offset: true }).safeParse(value).success, {
        message:
          "This record was changed by someone else while you were editing. Reload the page, review the newer version, and apply your changes again.",
      }),
    name: requiredTrimmed(2, 200, "Organization name"),
    description: requiredTrimmed(10, 5000, "Description"),
    websiteUrl: optionalPublicUrlSchema,
    organizationType: optionalTrimmed(100, "Organization type"),
    serviceAreaSummary: optionalTrimmed(500, "Service area summary"),
    accessibilitySummary: optionalTrimmed(1500, "Accessibility summary"),
    ...locationFields,
    contacts: contactsArraySchema,
  })
  .strict();

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

const deliveryModeInput = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? "NOT_SPECIFIED" : value),
  z.enum(["IN_PERSON", "REMOTE", "HYBRID", "NOT_SPECIFIED"]),
);

export const serviceCreateSchema = z
  .object({
    organizationId: requiredTrimmed(1, 64, "Organization"),
    title: requiredTrimmed(2, 200, "Service title"),
    summary: requiredTrimmed(10, 500, "Summary"),
    description: requiredTrimmed(10, 5000, "Description"),
    category: requiredTrimmed(2, 100, "Category"),
    deliveryMode: deliveryModeInput,
    accessibilitySummary: optionalTrimmed(1500, "Accessibility information"),
    eligibilitySummary: optionalTrimmed(2000, "Eligibility information"),
    contactInstructions: optionalTrimmed(1000, "Contact instructions"),
    ...locationFields,
  })
  .strict();

export const serviceUpdateSchema = serviceCreateSchema
  .extend({
    updatedAt: z
      .string()
      .trim()
      .min(1)
      .refine((value) => z.string().datetime({ offset: true }).safeParse(value).success, {
        message:
          "This record was changed by someone else while you were editing. Reload the page, review the newer version, and apply your changes again.",
      }),
  })
  .strict();

// ---------------------------------------------------------------------------
// Opportunity
// ---------------------------------------------------------------------------

export const opportunityTypeValues = ["EMPLOYMENT", "EDUCATION", "TRAINING", "SCHOLARSHIP"] as const;
export const inclusionClassificationValues = [
  "PWD_RESERVED",
  "EXPLICITLY_INCLUSIVE",
  "GENERAL_UNVERIFIED",
] as const;

const opportunityTypeInput = z.enum(opportunityTypeValues, {
  error: "An opportunity type is required.",
});

const inclusionClassificationInput = z.enum(inclusionClassificationValues, {
  error: "An inclusion classification is required.",
});

const boundedIntField = (label: string, min: number, max: number) =>
  z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? null : Number(value)),
    z
      .number({ error: `${label} must be a whole number.` })
      .int(`${label} must be a whole number.`)
      .min(min, `${label} must be at least ${min}.`)
      .max(max, `${label} must be at most ${max}.`)
      .nullable(),
  );

export const opportunityCreateSchema = z
  .object({
    organizationId: requiredTrimmed(1, 64, "Organization"),
    type: opportunityTypeInput,
    title: requiredTrimmed(2, 200, "Opportunity title"),
    summary: requiredTrimmed(10, 500, "Summary"),
    description: requiredTrimmed(10, 8000, "Description"),
    applicationUrl: optionalPublicUrlSchema,
    activeFrom: startDateOnlySchema,
    deadline: deadlineDateSchema,
    deliveryMode: deliveryModeInput,
    inclusionClassification: inclusionClassificationInput,
    disabilityEligibilitySummary: optionalTrimmed(2000, "Inclusion evidence summary"),
    eligibilitySummary: optionalTrimmed(2000, "Eligibility summary"),
    educationRequirement: optionalTrimmed(500, "Education requirement"),
    minimumAge: boundedIntField("Minimum age", 0, 120),
    maximumAge: boundedIntField("Maximum age", 0, 120),
    employmentType: optionalTrimmed(100, "Employment type"),
    compensationSummary: optionalTrimmed(1000, "Compensation summary"),
    ...locationFields,
  })
  .strict()
  .superRefine((opportunity, context) => {
    if (
      opportunity.minimumAge !== null &&
      opportunity.maximumAge !== null &&
      opportunity.minimumAge > opportunity.maximumAge
    ) {
      context.addIssue({
        code: "custom",
        path: ["maximumAge"],
        message: "The maximum age must be greater than or equal to the minimum age.",
      });
    }
    if (opportunity.activeFrom && opportunity.deadline && opportunity.activeFrom > opportunity.deadline) {
      context.addIssue({
        code: "custom",
        path: ["activeFrom"],
        message: "The active-from date must be on or before the deadline.",
      });
    }
  });

export const opportunityUpdateSchema = opportunityCreateSchema
  .extend({
    updatedAt: z
      .string()
      .trim()
      .min(1)
      .refine((value) => z.string().datetime({ offset: true }).safeParse(value).success, {
        message:
          "This record was changed by someone else while you were editing. Reload the page, review the newer version, and apply your changes again.",
      }),
  })
  .strict();

// ---------------------------------------------------------------------------
// Source references and verification records
// ---------------------------------------------------------------------------

export const sourceCreateSchema = z
  .object({
    url: publicSourceUrlSchema,
    title: requiredTrimmed(1, 300, "Source title"),
    accessedAt: instantDateSchema("Access date"),
    sourceDate: optionalInstantDateSchema("Source publication date").optional(),
  })
  .strict()
  .superRefine((source, context) => {
    if (source.sourceDate && source.sourceDate.getTime() > source.accessedAt.getTime()) {
      context.addIssue({
        code: "custom",
        path: ["sourceDate"],
        message: "The source publication date cannot be after the access date.",
      });
    }
  });

export const verificationCreateSchema = z
  .object({
    status: z.enum(["VERIFIED", "PENDING", "REJECTED"], {
      error: "A verification outcome is required.",
    }),
    verifiedAt: instantDateSchema("Verification date"),
    nextReviewAt: z
      .string()
      .trim()
      .transform((value, context) => {
        if (value === "") {
          return null;
        }
        try {
          const instant = bangladeshStartOfDayToInstant(value);
          if (!instant) throw new DeadlineValidationError("Invalid calendar date.");
          return instant;
        } catch {
          context.addIssue({ code: "custom", message: "Next review date must be a valid calendar date." });
          return null;
        }
      })
      .nullable(),
    internalNotes: optionalTrimmed(4000, "Internal verification notes"),
  })
  .strict()
  .superRefine((verification, context) => {
    if (verification.status !== "VERIFIED") {
      if (verification.nextReviewAt !== null) {
        context.addIssue({
          code: "custom",
          path: ["nextReviewAt"],
          message: "A next review date only applies to a successful verification.",
        });
      }
      return;
    }

    if (verification.nextReviewAt === null) {
      context.addIssue({
        code: "custom",
        path: ["nextReviewAt"],
        message: "A successful verification requires a next review date.",
      });
      return;
    }

    if (verification.nextReviewAt.getTime() <= verification.verifiedAt.getTime()) {
      context.addIssue({
        code: "custom",
        path: ["nextReviewAt"],
        message: "The next review date must be later than the verification date.",
      });
    }
  });

export type OrganizationCreateInput = z.infer<typeof organizationCreateSchema>;
export type OrganizationUpdateInput = z.infer<typeof organizationUpdateSchema>;
export type ServiceCreateInput = z.infer<typeof serviceCreateSchema>;
export type ServiceUpdateInput = z.infer<typeof serviceUpdateSchema>;
export type OpportunityCreateInput = z.infer<typeof opportunityCreateSchema>;
export type OpportunityUpdateInput = z.infer<typeof opportunityUpdateSchema>;
export type SourceCreateInput = z.infer<typeof sourceCreateSchema>;
export type VerificationCreateInput = z.infer<typeof verificationCreateSchema>;
