// @vitest-environment node

import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";

type ColumnInfo = {
  name: string;
  type: string;
  notnull: 0 | 1;
  dflt_value: string | null;
  pk: 0 | 1;
};

type ForeignKeyInfo = { table: string; from: string; to: string };

let temporaryDirectory: string | undefined;

function quoted(identifier: string) {
  return `"${identifier.replaceAll('"', '""')}"`;
}

function fixtureId(table: string) {
  return `fixture-${table.toLowerCase()}`;
}

function fixtureValue(table: string, column: ColumnInfo) {
  const name = column.name.toLowerCase();
  const type = column.type.toUpperCase();

  if (column.pk || name === "id") return fixtureId(table);
  if (name.includes("email")) return `${table.toLowerCase()}@example.invalid`;
  if (name.includes("url")) return `https://example.invalid/${table.toLowerCase()}`;
  if (name.includes("date") || name.endsWith("at") || type.includes("DATE")) {
    return "2026-01-02T03:04:05.000Z";
  }
  if (type.includes("INT") || type.includes("BOOL") || type.includes("REAL")) return 1;
  if (name.includes("json") || name.includes("metadata")) return "{}";
  return `Fictional ${table} ${column.name}`;
}

function phaseZeroTables(sqlite: Database.Database) {
  return (
    sqlite
      .prepare(
        `SELECT "name" FROM "sqlite_master"
         WHERE "type" = 'table' AND "name" NOT LIKE 'sqlite_%'
         ORDER BY "name"`,
      )
      .all() as Array<{ name: string }>
  ).map(({ name }) => name);
}

function foreignKeys(sqlite: Database.Database, table: string) {
  return sqlite.pragma(`foreign_key_list(${quoted(table)})`) as ForeignKeyInfo[];
}

function insertCompletePhaseZeroFixture(sqlite: Database.Database, tables: string[]) {
  const remaining = new Set(tables.filter((table) => table !== "User"));
  const inserted = new Set(["User"]);

  sqlite
    .prepare(
      `INSERT INTO "User"
        ("id", "email", "displayName", "role", "status", "createdAt", "updatedAt")
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      fixtureId("User"),
      "  Existing.User@Example.Invalid  ",
      "Fictional Existing User",
      "REFERRAL_OFFICER",
      "SUSPENDED",
      "2026-01-02T03:04:05.000Z",
      "2026-02-03T04:05:06.000Z",
    );

  while (remaining.size > 0) {
    let insertedThisPass = 0;

    for (const table of [...remaining]) {
      const tableForeignKeys = foreignKeys(sqlite, table);
      if (tableForeignKeys.some((foreignKey) => !inserted.has(foreignKey.table))) continue;

      const columns = sqlite.pragma(`table_info(${quoted(table)})`) as ColumnInfo[];
      const foreignKeyByColumn = new Map(
        tableForeignKeys.map((foreignKey) => [foreignKey.from, foreignKey]),
      );
      const values = new Map<string, unknown>();

      for (const column of columns) {
        const foreignKey = foreignKeyByColumn.get(column.name);
        if (foreignKey) {
          values.set(column.name, fixtureId(foreignKey.table));
        } else if (column.pk || column.notnull || column.dflt_value === null) {
          values.set(column.name, fixtureValue(table, column));
        }
      }

      const names = [...values.keys()];
      sqlite
        .prepare(
          `INSERT INTO ${quoted(table)} (${names.map(quoted).join(", ")})
           VALUES (${names.map(() => "?").join(", ")})`,
        )
        .run(...values.values());

      remaining.delete(table);
      inserted.add(table);
      insertedThisPass += 1;
    }

    if (insertedThisPass === 0) {
      throw new Error(`Could not build Phase 0 fixture for ${remaining.size} table(s).`);
    }
  }
}

afterEach(async () => {
  if (temporaryDirectory) {
    await rm(temporaryDirectory, { recursive: true, force: true });
    temporaryDirectory = undefined;
  }
});

describe("Phase 1A authentication migration", () => {
  it("preserves every Phase 0 table, record, relationship, and User default", async () => {
    temporaryDirectory = await mkdtemp(path.join(tmpdir(), "bscan-migration-test-"));
    const databasePath = path.join(temporaryDirectory, "migration.test.db");
    const sqlite = new Database(databasePath);
    const phase0Sql = await readFile(
      path.resolve("prisma/migrations/20260821000000_init/migration.sql"),
      "utf8",
    );
    const authenticationSql = await readFile(
      path.resolve(
        "prisma/migrations/20260821161541_phase_1a_authentication/migration.sql",
      ),
      "utf8",
    );
    const normalizationSql = await readFile(
      path.resolve(
        "prisma/migrations/20260821161600_normalize_auth_emails/migration.sql",
      ),
      "utf8",
    );

    try {
      sqlite.pragma("foreign_keys = ON");
      sqlite.exec(phase0Sql);
      const tables = phaseZeroTables(sqlite);
      insertCompletePhaseZeroFixture(sqlite, tables);

      const before = new Map(
        tables.map((table) => [
          table,
          sqlite.prepare(`SELECT * FROM ${quoted(table)} ORDER BY "id"`).all(),
        ]),
      );

      sqlite.exec(authenticationSql);
      sqlite.exec(normalizationSql);

      const user = sqlite
        .prepare(`SELECT * FROM "User" WHERE "id" = ?`)
        .get(fixtureId("User")) as Record<string, unknown>;
      expect(user.email).toBe("existing.user@example.invalid");
      expect(user.displayName).toBe("Fictional Existing User");
      expect(user.role).toBe("REFERRAL_OFFICER");
      expect(user.status).toBe("SUSPENDED");
      expect(user.createdAt).toBe("2026-01-02T03:04:05.000Z");
      expect(user.updatedAt).toBe("2026-02-03T04:05:06.000Z");
      expect(user.emailVerified).toBe(0);
      expect(user.image).toBeNull();
      expect(user.privacyNoticeAcknowledged).toBe(0);
      expect(user.privacyNoticeAcknowledgedAt).toBeNull();
      expect(user.privacyNoticeVersion).toBeNull();

      for (const table of tables.filter((name) => name !== "User")) {
        expect(sqlite.prepare(`SELECT * FROM ${quoted(table)} ORDER BY "id"`).all()).toEqual(
          before.get(table),
        );
      }

      expect(sqlite.pragma("foreign_key_check")).toEqual([]);
      for (const table of ["Account", "Session", "Verification"]) {
        expect(
          (sqlite.prepare(`SELECT COUNT(*) AS count FROM ${quoted(table)}`).get() as {
            count: number;
          }).count,
        ).toBe(0);
      }
    } finally {
      sqlite.close();
    }
  });
});
