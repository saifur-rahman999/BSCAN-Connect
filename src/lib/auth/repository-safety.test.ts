// @vitest-environment node

import { execFileSync } from "node:child_process";

import { describe, expect, it } from "vitest";

describe("authentication repository safety", () => {
  it("keeps secrets, local databases, and generated clients ignored", () => {
    for (const file of [
      ".env",
      ".env.local",
      "dev.db",
      "auth.test.db",
      "src/generated/prisma/client.ts",
    ]) {
      expect(() =>
        execFileSync("git", ["check-ignore", "--no-index", "--quiet", file], {
          cwd: process.cwd(),
          stdio: "ignore",
        }),
      ).not.toThrow();
    }
  });

  it("keeps the placeholder-only environment example trackable", () => {
    expect(() =>
      execFileSync("git", ["check-ignore", "--quiet", ".env.example"], {
        cwd: process.cwd(),
        stdio: "ignore",
      }),
    ).toThrow();
  });
});
