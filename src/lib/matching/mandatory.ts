import type {
  MandatoryCriterionInput,
  MandatoryEvaluationResult,
} from "@/lib/matching/candidates";
import type { PrivateMatchProfile } from "@/lib/matching/types";

/**
 * Mandatory structured eligibility evaluation (opportunities only).
 *
 * A known explicit contradiction yields FAIL (the record is excluded). An
 * unknown profile fact yields UNKNOWN: the record may remain a potential match
 * with a missing-information warning and is never excluded on an assumption.
 * Free-text or unreviewable operators always yield UNKNOWN.
 */

const mandatoryAreaLabels: Record<string, string> = {
  DISABILITY: "a disability-related requirement",
  AGE: "age",
  LOCATION: "location",
  EDUCATION: "education",
  SKILL: "skills",
  GENDER: "gender",
  ACCESSIBILITY: "accessibility requirements",
  DELIVERY_METHOD: "delivery method",
  OTHER: "other requirements",
};

function normalizeText(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

function splitListValue(value: string): string[] {
  return value
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter((entry) => entry !== "");
}

function parseAgeNumber(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d{1,3}$/.test(trimmed)) {
    return null;
  }
  return Number(trimmed);
}

export function evaluateMandatoryCriterion(
  profile: PrivateMatchProfile,
  criterion: MandatoryCriterionInput,
): MandatoryEvaluationResult {
  const areaLabel = mandatoryAreaLabels[criterion.criterionType] ?? "other requirements";
  const values = splitListValue(criterion.value);

  switch (criterion.criterionType) {
    case "AGE": {
      if (profile.ageYears === undefined) {
        return { result: "UNKNOWN", areaLabel };
      }
      let satisfied: boolean;
      switch (criterion.operator) {
        case "MINIMUM": {
          const min = parseAgeNumber(criterion.value);
          satisfied = min === null ? false : profile.ageYears >= min;
          if (min === null) return { result: "UNKNOWN", areaLabel };
          break;
        }
        case "MAXIMUM": {
          const max = parseAgeNumber(criterion.value);
          satisfied = max === null ? false : profile.ageYears <= max;
          if (max === null) return { result: "UNKNOWN", areaLabel };
          break;
        }
        case "EQUALS":
          satisfied = values.includes(String(profile.ageYears));
          break;
        case "RANGE": {
          const [minRaw, maxRaw] = criterion.value.split("-");
          const min = parseAgeNumber(minRaw ?? "");
          const max = parseAgeNumber(maxRaw ?? "");
          if (min === null || max === null) {
            return { result: "UNKNOWN", areaLabel };
          }
          satisfied = profile.ageYears >= min && profile.ageYears <= max;
          break;
        }
        default:
          return { result: "UNKNOWN", areaLabel };
      }
      return satisfied ? { result: "PASS", areaLabel } : { result: "FAIL", areaLabel };
    }

    case "LOCATION": {
      const userLocation = normalizeText(profile.location);
      if (userLocation === "" || values.length === 0) {
        return { result: "UNKNOWN", areaLabel };
      }
      if (
        values.includes("any") ||
        criterion.operator === "FREE_TEXT_REVIEW" ||
        criterion.operator === "INCLUDES_ALL"
      ) {
        return { result: "UNKNOWN", areaLabel };
      }
      return values.includes(userLocation)
        ? { result: "PASS", areaLabel }
        : { result: "FAIL", areaLabel };
    }

    case "EDUCATION":
    case "GENDER":
    case "DISABILITY":
    case "SKILL": {
      const factPool =
        criterion.criterionType === "EDUCATION"
          ? [normalizeText(profile.education)]
          : criterion.criterionType === "GENDER"
            ? [normalizeText(profile.gender)]
            : criterion.criterionType === "DISABILITY"
              ? profile.disabilityContext.map(normalizeText)
              : profile.skills.map(normalizeText);
      const knownFacts = factPool.filter((entry) => entry !== "");
      if (knownFacts.length === 0 || values.length === 0) {
        return { result: "UNKNOWN", areaLabel };
      }
      if (
        criterion.operator === "FREE_TEXT_REVIEW" ||
        criterion.operator === "MINIMUM" ||
        criterion.operator === "MAXIMUM" ||
        criterion.operator === "RANGE"
      ) {
        return { result: "UNKNOWN", areaLabel };
      }
      const overlap = values.some((value) => knownFacts.includes(value));
      return overlap ? { result: "PASS", areaLabel } : { result: "FAIL", areaLabel };
    }

    default:
      // ACCESSIBILITY, OTHER, and unrecognized combinations require human
      // review and can never exclude automatically.
      return { result: "UNKNOWN", areaLabel };
  }
}
