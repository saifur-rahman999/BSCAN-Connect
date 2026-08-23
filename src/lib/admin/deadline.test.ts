import { describe, expect, it } from "vitest";

import {
  bangladeshDeadlineToInstant,
  bangladeshStartOfDayToInstant,
  DeadlineValidationError,
  formatBangladeshDate,
  isOpportunityExpired,
} from "@/lib/admin/deadline";

describe("Bangladesh deadline interpretation", () => {
  it("stores a date-only deadline as the last moment of that Bangladesh day", () => {
    // September 1, 2026 end-of-day in Asia/Dhaka (UTC+6) = 17:59:59.999 UTC.
    const instant = bangladeshDeadlineToInstant("2026-09-01");

    expect(instant).not.toBeNull();
    expect(instant!.toISOString()).toBe("2026-09-01T17:59:59.999Z");
  });

  it("keeps the whole deadline day open and expires immediately afterwards", () => {
    const instant = bangladeshDeadlineToInstant("2026-09-01")!;

    const dayBefore = new Date("2026-08-31T12:00:00.000Z");
    const morningOfDeadlineDhaka = new Date("2026-09-01T02:00:00.000Z"); // 8am Dhaka
    const lateOnDeadlineDhaka = new Date("2026-09-01T17:59:59.998Z"); // 11:59:59.998pm Dhaka
    const justAfterDeadline = new Date("2026-09-01T18:00:00.000Z"); // midnight Sept 2 Dhaka

    expect(isOpportunityExpired(instant, dayBefore)).toBe(false);
    expect(isOpportunityExpired(instant, morningOfDeadlineDhaka)).toBe(false);
    expect(isOpportunityExpired(instant, lateOnDeadlineDhaka)).toBe(false);
    expect(isOpportunityExpired(instant, justAfterDeadline)).toBe(true);
    expect(isOpportunityExpired(instant, new Date("2026-09-02T00:00:01.000Z"))).toBe(true);
  });

  it("treats a missing optional deadline as never expired", () => {
    expect(isOpportunityExpired(null, new Date())).toBe(false);
  });

  it("converts a start date to the first moment of that Bangladesh day", () => {
    const instant = bangladeshStartOfDayToInstant("2026-09-01");

    expect(instant).not.toBeNull();
    expect(instant!.toISOString()).toBe("2026-08-31T18:00:00.000Z");
  });

  it.each([
    "",
   "   ",
    "not-a-date",
    "2026-13-45",
    "09/01/2026",
    "2026-2-30",
  ])("rejects the malformed date input %j", (input) => {
    expect(() => bangladeshDeadlineToInstant(input)).toThrow(DeadlineValidationError);
    expect(() => bangladeshStartOfDayToInstant(input)).toThrow(DeadlineValidationError);
  });

  it("formats instants as Bangladesh-local calendar dates for display round-trips", () => {
    const storedDeadline = bangladeshDeadlineToInstant("2026-09-01")!;

    expect(formatBangladeshDate(storedDeadline)).toBe("2026-09-01");
  });
});
