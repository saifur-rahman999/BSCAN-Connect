import { z } from "zod";

export class ConcurrencyError extends Error {
  constructor(
    message = "This record was changed by someone else while you were editing. Reload the page, review the newer version, and apply your changes again.",
  ) {
    super(message);
    this.name = "ConcurrencyError";
  }
}

export class WorkflowValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WorkflowValidationError";
  }
}

const isoTimestampSchema = z
  .string()
  .trim()
  .refine((value) => z.string().datetime({ offset: true }).safeParse(value).success, {
    message: "The concurrency token is missing or invalid.",
  });

/**
 * Parses the optimistic-concurrency token carried by every edit form as a
 * strict ISO timestamp. Create operations never use a sentinel value.
 */
export function parseConcurrencyToken(value: unknown): Date {
  const parsed = isoTimestampSchema.safeParse(value);
  if (!parsed.success) {
    throw new ConcurrencyError();
  }

  const instant = new Date(parsed.data);
  return instant;
}
