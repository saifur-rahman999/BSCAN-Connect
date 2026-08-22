// @vitest-environment node

import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";

import { verifyPassword } from "@/lib/auth/password";

let temporaryDirectory: string | undefined;

async function createMigratedDatabase() {
  temporaryDirectory = await mkdtemp(path.join(tmpdir(), "bscan-seed-test-"));
  const databasePath = path.join(temporaryDirectory, "seed.test.db");
  const sqlite = new Database(databasePath);
  const migrationDirectories = (
    await readdir(path.resolve("prisma/migrations"), { withFileTypes: true })
  )
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  for (const directory of migrationDirectories) {
    sqlite.exec(
      await readFile(
        path.resolve("prisma/migrations", directory, "migration.sql"),
        "utf8",
      ),
    );
  }

  sqlite.close();
  return databasePath;
}

function runSeed(
  databasePath: string,
  overrides: Record<string, string | undefined> = {},
) {
  return spawnSync(
    process.execPath,
    [
      "--import",
      "./prisma/tsx-preload.mjs",
      "--import",
      "tsx",
      "prisma/seed.ts",
    ],
    {
    cwd: path.resolve("."),
    encoding: "utf8",
    env: {
      ...process.env,
      NODE_ENV: "test",
      DATABASE_URL: `file:${databasePath.replaceAll("\\", "/")}`,
      DEV_ADMIN_EMAIL: "admin@fictional-bscan.test",
      DEV_ADMIN_PASSWORD: "fictional-admin-password-123",
      DEV_ADMIN_NAME: "Fictional Development Admin",
      ...overrides,
    },
    },
  );
}

afterEach(async () => {
  if (temporaryDirectory) {
    await rm(temporaryDirectory, { recursive: true, force: true });
    temporaryDirectory = undefined;
  }
});

describe("development administrator seed", () => {
  it("creates one safe administrator and remains idempotent without credential output", async () => {
    const databasePath = await createMigratedDatabase();
    const first = runSeed(databasePath);
    const second = runSeed(databasePath);

    expect(first.status).toBe(0);
    expect(second.status).toBe(0);

    const combinedOutput = `${first.stdout}${first.stderr}${second.stdout}${second.stderr}`;
    expect(combinedOutput).not.toContain("admin@fictional-bscan.test");
    expect(combinedOutput).not.toContain("fictional-admin-password-123");
    expect(combinedOutput).not.toContain("Fictional Development Admin");

    const sqlite = new Database(databasePath, { readonly: true });
    try {
      const users = sqlite.prepare(`SELECT * FROM "User"`).all() as Array<
        Record<string, unknown>
      >;
      const accounts = sqlite.prepare(`SELECT * FROM "Account"`).all() as Array<
        Record<string, unknown>
      >;

      expect(users).toHaveLength(1);
      expect(accounts).toHaveLength(1);
      expect(users[0].role).toBe("BSCAN_ADMIN");
      expect(users[0].status).toBe("ACTIVE");
      expect(users[0].emailVerified).toBe(0);
      expect(users[0].privacyNoticeAcknowledged).toBe(0);
      expect(users[0].privacyNoticeAcknowledgedAt).toBeNull();
      expect(users[0].privacyNoticeVersion).toBeNull();
      expect(accounts[0].providerId).toBe("credential");
      expect(accounts[0].issuer).toBe("local:credential");
      expect(
        await verifyPassword({
          hash: String(accounts[0].password),
          password: "fictional-admin-password-123",
        }),
      ).toBe(true);
    } finally {
      sqlite.close();
    }
  }, 90_000);

  it("refuses to promote an existing non-administrator", async () => {
    const databasePath = await createMigratedDatabase();
    const sqlite = new Database(databasePath);
    try {
      sqlite
        .prepare(
          `INSERT INTO "User"
            ("id", "email", "displayName", "role", "status", "createdAt", "updatedAt")
           VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        )
        .run(
          "fictional-existing-user",
          "admin@fictional-bscan.test",
          "Fictional Existing User",
          "PWD_USER",
          "ACTIVE",
        );
    } finally {
      sqlite.close();
    }

    const result = runSeed(databasePath);
    expect(result.status).not.toBe(0);

    const readOnly = new Database(databasePath, { readonly: true });
    try {
      const user = readOnly
        .prepare(`SELECT "role" FROM "User" WHERE "id" = ?`)
        .get("fictional-existing-user") as { role: string };
      expect(user.role).toBe("PWD_USER");
      expect(
        (readOnly.prepare(`SELECT COUNT(*) AS count FROM "Account"`).get() as {
          count: number;
        }).count,
      ).toBe(0);
    } finally {
      readOnly.close();
    }
  }, 30_000);

  it("fails safely when required variables are missing", async () => {
    const databasePath = await createMigratedDatabase();
    const result = runSeed(databasePath, { DEV_ADMIN_PASSWORD: "" });

    expect(result.status).not.toBe(0);
    expect(`${result.stdout}${result.stderr}`).not.toContain(
      "fictional-admin-password-123",
    );
  }, 30_000);
});
