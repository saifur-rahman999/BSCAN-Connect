// @vitest-environment node

import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";

let temporaryDirectory: string | undefined;

const PRE_EXISTING_MIGRATION_SHA256: Record<string, string> = {
  "20260821000000_init":
    "a25fd0661bf09776391d592b4e9f50c38d2b9590e301ca23dab44e5e0c91cbca",
  "20260821161541_phase_1a_authentication":
    "0881b41d4c75d67e8dd4376e717f2932d9f883c0089dfa2972df861564f8a219",
  "20260821161600_normalize_auth_emails":
    "ce2c48f1e1e3254423af68245a2f0fdd6098641dd1b95489a77dc825d6629675",
  "20260822055704_phase_1b_profile":
    "dcc899f68263986d446357d5302db65bd20574b04fff444d03958e869495adc3",
  "20260822074433_phase_1b_remediation_notifications":
    "bfd8c093654b3091928deabca9b51161da47033e95251de2b35c5ac13ff17e38",
  "20260822091647_phase_1b_notification_concurrency":
    "8cb75b92642290ab539f8ba9c9316ac8993fa27d546c6f55d7fc993a8b02efa4",
};

const NEW_MIGRATION = "20260823000000_phase_1_admin_content_fields";

function sha256(content: string) {
  return createHash("sha256").update(content).digest("hex");
}

async function migrationPath(name: string) {
  return path.resolve("prisma/migrations", name, "migration.sql");
}

function tableColumns(sqlite: Database.Database, table: string) {
  const columns = sqlite.pragma(`table_info("${table.replaceAll('"', '""')}")`) as Array<{
    name: string;
    type: string;
  }>;
  return columns.map((column) => `${column.name} ${column.type.toUpperCase()}`);
}

async function withSqliteDatabase<T>(databasePath: string, run: (sqlite: Database.Database) => Promise<T>) {
  const sqlite = new Database(databasePath);
  try {
    return await run(sqlite);
  } finally {
    sqlite.close();
  }
}

afterEach(async () => {
  if (temporaryDirectory) {
    await rm(temporaryDirectory, { recursive: true, force: true });
    temporaryDirectory = undefined;
  }
});

describe("Phase 1 admin content migration", () => {
  it("keeps every pre-existing migration file byte-for-byte unchanged", async () => {
    for (const [name, expectedHash] of Object.entries(PRE_EXISTING_MIGRATION_SHA256)) {
      const content = await readFile(await migrationPath(name), "utf8");
      expect(sha256(content), `Migration ${name} must remain unchanged`).toBe(expectedHash);
    }

    // Structural invariants that hold only while the original files are intact.
    const initSql = await readFile(await migrationPath("20260821000000_init"), "utf8");
    expect(initSql).toContain('CREATE TABLE "User"');
    expect(initSql).toContain('CREATE TABLE "AuditLog"');

    // The new migration is purely additive.
    const newSql = await readFile(await migrationPath(NEW_MIGRATION), "utf8");
    expect(newSql.trim()).toBe(
      [
        "-- AlterTable",
        'ALTER TABLE "Organization" ADD COLUMN "accessibilitySummary" TEXT;',
        'ALTER TABLE "Organization" ADD COLUMN "organizationType" TEXT;',
        'ALTER TABLE "Organization" ADD COLUMN "serviceAreaSummary" TEXT;',
        "",
        "-- AlterTable",
        'ALTER TABLE "Opportunity" ADD COLUMN "eligibilitySummary" TEXT;',
      ].join("\n"),
    );
  });

  it("applies the full chain onto a clean database and adds nullable columns", async () => {
    temporaryDirectory = await mkdtemp(path.join(tmpdir(), "bscan-migration-clean-"));
    const databasePath = path.join(temporaryDirectory, "clean.test.db");
    await withSqliteDatabase(databasePath, async (sqlite) => {
      const directories = (await readdir(path.resolve("prisma/migrations"), { withFileTypes: true }))
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort();
      expect(directories).toContain(NEW_MIGRATION);

      for (const directory of directories) {
        sqlite.exec(await readFile(await migrationPath(directory), "utf8"));
      }

      const organizationColumns = tableColumns(sqlite, "Organization");
      expect(organizationColumns).toContain("organizationType TEXT");
      expect(organizationColumns).toContain("serviceAreaSummary TEXT");
      expect(organizationColumns).toContain("accessibilitySummary TEXT");

      const opportunityColumns = tableColumns(sqlite, "Opportunity");
      expect(opportunityColumns).toContain("eligibilitySummary TEXT");

      for (const column of sqlite.pragma('table_info("Organization")') as Array<{
        name: string;
        notnull: number;
        dflt_value: string | null;
      }>) {
        if (["organizationType", "serviceAreaSummary", "accessibilitySummary"].includes(column.name)) {
          expect(column.notnull).toBe(0);
          expect(column.dflt_value).toBeNull();
        }
      }

      expect(sqlite.pragma("foreign_key_check")).toEqual([]);
    });
  });

  it("preserves existing users and profiles when the new migration runs on a populated Phase 1B database", async () => {
    temporaryDirectory = await mkdtemp(path.join(tmpdir(), "bscan-migration-populated-"));
    const databasePath = path.join(temporaryDirectory, "populated.test.db");
    await withSqliteDatabase(databasePath, async (sqlite) => {
      const directories = (await readdir(path.resolve("prisma/migrations"), { withFileTypes: true }))
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort();

      // Apply everything except the new additive migration.
      for (const directory of directories.filter((name) => name !== NEW_MIGRATION)) {
        sqlite.exec(await readFile(await migrationPath(directory), "utf8"));
      }

      sqlite.pragma("foreign_keys = ON");
      sqlite
        .prepare(
          `INSERT INTO "User" ("id","email","displayName","role","status","privacyNoticeAcknowledged","createdAt","updatedAt")
           VALUES (?,?,?,?,?,?,?,?)`,
        )
        .run(
          "fixture-user",
          "fixture.user@example.invalid",
          "Fictional Fixture User",
          "PWD_USER",
          "ACTIVE",
          1,
          "2026-01-02T03:04:05.000Z",
          "2026-02-03T04:05:06.000Z",
        );
      sqlite
        .prepare(
          `INSERT INTO "UserProfile" ("id","userId","consentToMatching","createdAt","updatedAt")
           VALUES (?,?,?,?,?)`,
        )
        .run(
          "fixture-profile",
          "fixture-user",
          1,
          "2026-01-02T03:04:05.000Z",
          "2026-02-03T04:05:06.000Z",
        );

      const userBefore = sqlite.prepare(`SELECT * FROM "User" WHERE "id" = ?`).get("fixture-user");
      const profileBefore = sqlite.prepare(`SELECT * FROM "UserProfile" WHERE "id" = ?`).get("fixture-profile");

      sqlite.exec(await readFile(await migrationPath(NEW_MIGRATION), "utf8"));

      const userAfter = sqlite.prepare(`SELECT * FROM "User" WHERE "id" = ?`).get("fixture-user");
      const profileAfter = sqlite.prepare(`SELECT * FROM "UserProfile" WHERE "id" = ?`).get("fixture-profile");
      expect(userAfter).toEqual(userBefore);
      expect(profileAfter).toEqual(profileBefore);

      // The new columns exist on the populated database with null defaults.
      const orgResult = sqlite
        .prepare(
          `INSERT INTO "Organization"
             ("id","name","slug","description","status","createdAt","updatedAt")
           VALUES (?,?,?,?,?,?,?) RETURNING "organizationType","serviceAreaSummary","accessibilitySummary"`,
        )
        .get(
          "fixture-org",
          "Fictional Fixture Organization",
          "fictional-fixture-organization",
          "A fictional fixture description.",
          "DRAFT",
          "2026-01-02T03:04:05.000Z",
          "2026-02-03T04:05:06.000Z",
        ) as Record<string, unknown>;
      expect(orgResult.organizationType).toBeNull();
      expect(orgResult.serviceAreaSummary).toBeNull();
      expect(orgResult.accessibilitySummary).toBeNull();

      expect(sqlite.pragma("foreign_key_check")).toEqual([]);
    });
  });
});
