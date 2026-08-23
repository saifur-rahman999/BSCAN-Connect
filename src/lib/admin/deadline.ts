import { z } from "zod";

export const BANGLADESH_TIME_ZONE = "Asia/Dhaka";

const dateOnlySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Dates must use the YYYY-MM-DD format.");

const BANGLADESH_OFFSET_MS = 6 * 60 * 60 * 1000;

function parseDateOnly(value: string) {
  const parsed = dateOnlySchema.safeParse(value);
  if (!parsed.success) {
    return null;
  }

  const instant = new Date(`${parsed.data}T00:00:00+06:00`);
  if (Number.isNaN(instant.getTime())) {
    return null;
  }

  // Validate against the Bangladesh calendar date, not the UTC date.
  const localView = new Date(instant.getTime() + BANGLADESH_OFFSET_MS);
  const [year, month, day] = parsed.data.split("-").map(Number);
  const roundTrip = `${localView.getUTCFullYear()}-${String(localView.getUTCMonth() + 1).padStart(2, "0")}-${String(
    localView.getUTCDate(),
  ).padStart(2, "0")}`;
  if (
    localView.getUTCFullYear() !== year ||
    localView.getUTCMonth() + 1 !== month ||
    localView.getUTCDate() !== day
  ) {
    return null;
  }
  if (roundTrip < "1971-01-01" || roundTrip > "2100-12-31") {
    return null;
  }

  return { calendarDate: parsed.data, startOfDayInstant: instant };
}

/**
 * A date-only opportunity deadline is interpreted in Bangladesh local time:
 * the deadline covers the whole selected calendar day in Asia/Dhaka, so the
 * stored boundary instant is the *start of the next* Dhaka day (exclusive).
 * Bangladesh has no daylight saving time, so this conversion is deterministic.
 */
export function bangladeshDeadlineToInstant(value: string | null | undefined): Date | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (value.trim() === "") {
    throw new DeadlineValidationError("Deadline must be a valid YYYY-MM-DD calendar date.");
  }

  const parsed = parseDateOnly(value);
  if (!parsed) {
    throw new DeadlineValidationError("Deadline must be a valid YYYY-MM-DD calendar date.");
  }

  return new Date(parsed.startOfDayInstant.getTime() + 24 * 60 * 60 * 1000 - 1);
}

/**
 * A date-only availability start date means the beginning of that calendar
 * day in Asia/Dhaka.
 */
export function bangladeshStartOfDayToInstant(value: string | null | undefined): Date | null {
  if (value === null || value === undefined) {
    return null;
  }
  if (value.trim() === "") {
    throw new DeadlineValidationError(
      "The active-from date must be a valid YYYY-MM-DD calendar date.",
    );
  }

  const parsed = parseDateOnly(value);
  if (!parsed) {
    throw new DeadlineValidationError(
      "The active-from date must be a valid YYYY-MM-DD calendar date.",
    );
  }

  return parsed.startOfDayInstant;
}

/** True when `now` is at or after the exclusive deadline instant. */
export function isOpportunityExpired(deadline: Date | null, now: Date): boolean {
  if (!deadline) {
    return false;
  }
  return now.getTime() >= deadline.getTime();
}

/** Formats an instant as a Bangladesh-local calendar date for display. */
export function formatBangladeshDate(instant: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: BANGLADESH_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant);
}

export class DeadlineValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DeadlineValidationError";
  }
}
