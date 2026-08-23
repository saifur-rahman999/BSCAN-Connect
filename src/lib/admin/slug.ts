const SLUG_MAX_BASE_LENGTH = 80;
const MAX_SEQUENTIAL_ATTEMPTS = 50;

export function slugifyBase(text: string): string {
  const base = text
    .normalize("NFKD")
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX_BASE_LENGTH)
    .replace(/-+$/g, "");

  return base.length > 0 ? base : "record";
}

/**
 * Generates a unique slug from a deterministic base with a sequential
 * collision suffix, falling back to a random suffix after bounded retries.
 * The caller supplies the uniqueness probe so the helper stays decoupled
 * from any particular Prisma model.
 */
export async function generateUniqueSlug(
  baseText: string,
  isTaken: (slug: string) => Promise<boolean>,
): Promise<string> {
  const base = slugifyBase(baseText);

  if (!(await isTaken(base))) {
    return base;
  }

  for (let attempt = 2; attempt <= MAX_SEQUENTIAL_ATTEMPTS; attempt += 1) {
    const candidate = `${base}-${attempt}`;
    if (!(await isTaken(candidate))) {
      return candidate;
    }
  }

  for (let fallbackAttempt = 0; fallbackAttempt < 10; fallbackAttempt += 1) {
    const candidate = `${base}-${crypto.randomUUID().slice(0, 8)}`;
    if (!(await isTaken(candidate))) {
      return candidate;
    }
  }

  throw new Error("Could not generate a unique slug.");
}
