// @vitest-environment node

import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";

let temporaryDirectory: string | undefined;

async function phaseZeroDatabase(emails: string[]) {
  temporaryDirectory = await mkdtemp(path.join(tmpdir(), "bscan-email-check-test-"));
  const databasePath = path.join(temporaryDirectory, "phase0.test.db");
  const sqlite = new Database(databasePath);

  try {
    sqlite.exec(
      await readFile(
        path.resolve("prisma/migrations/20260821000000_init/migration.sql"),
        "utf8",
      ),
    );
    const insert = sqlite.prepare(
      `INSERT INTO "User"
        ("id", "email", "displayName", "role", "status", "createdAt", "updatedAt")
       VALUES (?, ?, ?, 'PWD_USER', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    );
    emails.forEach((email, index) =>
      insert.run(`fictional-user-${index + 1}`, email, `Fictional User ${index + 1}`),
    );
  } finally {
    sqlite.close();
  }

  return databasePath;
}

function runCollisionCheck(databasePath: string) {
  return spawnSync(
    process.execPath,
    [
      "--import",
      "./prisma/tsx-preload.mjs",
      "--import",
      "tsx",
      "prisma/check-email-collisions.ts",
    ],
    {
      cwd: path.resolve("."),
      encoding: "utf8",
      env: {
        ...process.env,
        DATABASE_URL: `file:${databasePath.replaceAll("\\", "/")}`,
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

describe("normalized email collision checker", () => {
  it.each([
    ["case-only", ["First.User@Example.Invalid", "first.user@example.invalid"]],
    ["whitespace", [" first.user@example.invalid ", "first.user@example.invalid"]],
  ])("rejects %s collisions without printing email addresses", async (_label, emails) => {
    const result = runCollisionCheck(await phaseZeroDatabase(emails));
    const output = `${result.stdout}${result.stderr}`;

    expect(result.status).toBe(1);
    expect(output).toMatch(/1 collision group/);
    for (const email of emails) {
      expect(output).not.toContain(email);
    }
  });

  it("passes distinct canonical emails without changing the database", async () => {
    const databasePath = await phaseZeroDatabase([
      "first.user@example.invalid",
      "second.user@example.invalid",
    ]);
    const result = runCollisionCheck(databasePath);
    const sqlite = new Database(databasePath, { readonly: true });

    try {
      expect(result.status).toBe(0);
      expect(result.stdout).toMatch(/passed for 2 user record/);
      expect(
        (sqlite.prepare(`SELECT COUNT(*) AS count FROM "User"`).get() as { count: number })
          .count,
      ).toBe(2);
    } finally {
      sqlite.close();
    }
  });
});
