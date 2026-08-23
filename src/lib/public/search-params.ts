import { z } from "zod";

/**
 * Public discovery search/filter parameter parsing.
 *
 * - Enum-controlled filters use the existing Prisma enums only.
 * - Open string fields (q, district, category) are length-bounded; values for
 *   district/category are additionally checked against the distinct values
 *   currently offered by visible public records before being used as filters
 *   (see public-repository.ts).
 * - No canonical category/district list is invented here and administrator
 *   validation is not modified for filter convenience.
 */

const trimmedBounded = (max: number) =>
  z
    .string()
    .max(10_000)
    .catch("")
    .transform((value) => value.trim().slice(0, max));

export const opportunityTypes = ["EMPLOYMENT", "EDUCATION", "TRAINING", "SCHOLARSHIP"] as const;
export const deliveryModes = ["IN_PERSON", "REMOTE", "HYBRID", "NOT_SPECIFIED"] as const;
export const inclusionClassifications = [
  "PWD_RESERVED",
  "EXPLICITLY_INCLUSIVE",
  "GENERAL_UNVERIFIED",
] as const;

export type PublicSearchFilters = {
  q: string;
  district: string;
};

export type ServiceSearchFilters = PublicSearchFilters & {
  category: string;
  deliveryMode: (typeof deliveryModes)[number] | "";
};

export type OpportunitySearchFilters = PublicSearchFilters & {
  type: (typeof opportunityTypes)[number] | "";
  classification: (typeof inclusionClassifications)[number] | "";
  deliveryMode: (typeof deliveryModes)[number] | "";
  includeClosed: boolean;
};

const baseShape = {
  q: trimmedBounded(100).catch(""),
  district: trimmedBounded(80).catch(""),
};

const serviceShape = {
  ...baseShape,
  category: trimmedBounded(100).catch(""),
  deliveryMode: z
    .union([z.enum(deliveryModes), z.literal("")])
    .catch("")
    .default(""),
};

const opportunityShape = {
  ...baseShape,
  type: z
    .union([z.enum(opportunityTypes), z.literal("")])
    .catch("")
    .default(""),
  classification: z
    .union([z.enum(inclusionClassifications), z.literal("")])
    .catch("")
    .default(""),
  deliveryMode: serviceShape.deliveryMode,
  closed: z.string().trim().max(4).optional().default(""),
};

function normalize(raw: Record<string, unknown>) {
  const normalized: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string") {
      normalized[key] = value;
    }
  }
  return normalized;
}

export function parsePublicOrganizationParams(
  raw: Record<string, unknown>,
): PublicSearchFilters {
  const parsed = z.object(baseShape).parse(normalize(raw));
  return { q: parsed.q, district: parsed.district };
}

export function parsePublicServiceParams(
  raw: Record<string, unknown>,
): ServiceSearchFilters {
  return z.object(serviceShape).parse(normalize(raw));
}

export function parsePublicOpportunityParams(
  raw: Record<string, unknown>,
): OpportunitySearchFilters {
  const parsed = z.object(opportunityShape).parse(normalize(raw));
  return {
    q: parsed.q,
    district: parsed.district,
    type: parsed.type,
    classification: parsed.classification,
    deliveryMode: parsed.deliveryMode,
    includeClosed: parsed.closed === "1" || parsed.closed === "true",
  };
}
