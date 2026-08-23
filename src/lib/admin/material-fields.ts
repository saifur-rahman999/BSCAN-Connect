/**
 * Central definition of "material" content fields per entity.
 *
 * A material change to a PUBLISHED record moves it to NEEDS_REVIEW in the
 * same transaction as the edit: publication and verification history are
 * preserved, but a new verification is required before the record may be
 * published again. Non-material administrative edits (no changed material
 * field) may remain published; when uncertain, prefer NEEDS_REVIEW.
 *
 * Contact-set changes on an organization count as material because public
 * contact information is part of what verification attests to.
 */
export const materialFieldsByEntity = {
  ORGANIZATION: [
    "name",
    "description",
    "websiteUrl",
    "organizationType",
    "serviceAreaSummary",
    "accessibilitySummary",
    "division",
    "district",
    "upazila",
  ],
  SERVICE: [
    "title",
    "summary",
    "description",
    "category",
    "deliveryMode",
    "accessibilitySummary",
    "eligibilitySummary",
    "contactInstructions",
    "division",
    "district",
    "upazila",
  ],
  OPPORTUNITY: [
    "type",
    "title",
    "summary",
    "description",
    "applicationUrl",
    "activeFrom",
    "deadline",
    "deliveryMode",
    "inclusionClassification",
    "disabilityEligibilitySummary",
    "eligibilitySummary",
    "educationRequirement",
    "minimumAge",
    "maximumAge",
    "employmentType",
    "compensationSummary",
    "division",
    "district",
    "upazila",
  ],
} as const;

export type AdminEntityType = keyof typeof materialFieldsByEntity;

export function materialFieldsFor(entityType: AdminEntityType): readonly string[] {
  return materialFieldsByEntity[entityType];
}

function normalizeValue(value: unknown): unknown {
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed === "" ? null : trimmed;
  }
  return value;
}

function fieldValuesEqual(a: unknown, b: unknown): boolean {
  const normalizedA = normalizeValue(a);
  const normalizedB = normalizeValue(b);

  if (normalizedA instanceof Date && normalizedB instanceof Date) {
    return normalizedA.getTime() === normalizedB.getTime();
  }
  if (normalizedA === null || normalizedA === undefined) {
    return normalizedB === null || normalizedB === undefined;
  }
  if (normalizedB === null || normalizedB === undefined) {
    return false;
  }
  return normalizedA === normalizedB;
}

/** Returns the sorted names of material fields whose value actually changed. */
export function computeMaterialChanges(
  entityType: AdminEntityType,
  current: Record<string, unknown>,
  submitted: Record<string, unknown>,
): string[] {
  return materialFieldsFor(entityType)
    .filter((field) => !fieldValuesEqual(current[field], submitted[field]))
    .sort();
}
