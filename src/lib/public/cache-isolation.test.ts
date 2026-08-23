import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Architectural assertion for personalized-cache isolation (Demo Phase 2).
 *
 * Personalized results (match explanations, saved-state) and the private
 * profile data behind them must never enter a shared route cache, cached
 * functions, static generation output, or per-route revalidation windows.
 *
 * This test reads the source tree directly: if anyone later wraps a
 * personalized loader in React `cache()`/`unstable_cache`, adds
 * `generateStaticParams`/`revalidate` to the personalized routes, or imports
 * `next/cache` inside the matching/saved/public layers, it fails.
 */

const repoRoot = path.resolve(__dirname, "..", "..", "..");

const personalDataModules = [
  "src/lib/matching",
  "src/lib/saved",
  "src/lib/public",
];

const personalizedRoutes = [
  "src/app/support/[slug]/page.tsx",
  "src/app/opportunities/[slug]/page.tsx",
  "src/app/organizations/[slug]/page.tsx",
  "src/app/saved/page.tsx",
];

async function listFilesRecursively(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFilesRecursively(full)));
    } else if (/\.(ts|tsx)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
        // Test files are excluded: they legitimately seed databases and quote
        // the very patterns this architectural guard forbids in production code.
        files.push(full);
      }
  }
  return files;
}

describe("personalized cache isolation", () => {
  it("never caches matching, saved, or public data modules", async () => {
    for (const relativeDir of personalDataModules) {
      const directory = path.join(repoRoot, relativeDir);
      if (!(await stat(directory).catch(() => null))) {
        continue;
      }
      for (const file of await listFilesRecursively(directory)) {
        const source = await readFile(file, "utf8");
        expect(source, `${file} must not use React cache()`).not.toMatch(
          /\bcache\s*\(\s*(async\s*)?\(/,
        );
        expect(source, `${file} must not use unstable_cache`).not.toContain(
          "unstable_cache",
        );
        expect(source, `${file} must not import next/cache`).not.toContain(
          'from "next/cache"',
        );
      }
    }
  });

  it("keeps personalized routes fully dynamic (no static generation or revalidation)", async () => {
    for (const relativeFile of personalizedRoutes) {
      const file = path.join(repoRoot, relativeFile);
      const source = await readFile(file, "utf8");
      expect(source, `${relativeFile} must not export generateStaticParams`).not.toContain(
        "generateStaticParams",
      );
      expect(source, `${relativeFile} must not export revalidate`).not.toMatch(
        /export\s+const\s+revalidate/,
      );
    }
  });

  it("does not persist or log match inputs/results", async () => {
    const matchingDir = path.join(repoRoot, "src/lib/matching");
    for (const file of await listFilesRecursively(matchingDir)) {
      const source = await readFile(file, "utf8");
      expect(source, `${file} must not write to Prisma models`).not.toMatch(
        /\.(create|update|upsert|deleteMany|delete)\s*\(/,
      );
      expect(source, `${file} must not contain console logging`).not.toMatch(
        /console\.(log|info|warn|error)/,
      );
    }
  });
});
