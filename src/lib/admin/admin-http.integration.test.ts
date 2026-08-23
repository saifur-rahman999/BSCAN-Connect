// @vitest-environment node

import { randomBytes } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";

import Database from "better-sqlite3";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { PrismaClient, UserRole, UserStatus } from "@/generated/prisma/client";
import { createPrismaClient } from "@/lib/prisma-client";

let temporaryDirectory: string;
let databasePath: string;
let baseURL: string;
let serverProcess: ChildProcess;
let prisma: PrismaClient;
let serverOutput = "";

async function availablePort() {
  return new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

async function applyMigrations(targetPath: string) {
  const sqlite = new Database(targetPath);
  const migrations = (
    await readdir(path.resolve("prisma/migrations"), { withFileTypes: true })
  )
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  try {
    for (const migration of migrations) {
      sqlite.exec(
        await readFile(
          path.resolve("prisma/migrations", migration, "migration.sql"),
          "utf8",
        ),
      );
    }
  } finally {
    sqlite.close();
  }
}

async function waitForServer() {
  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error(`The isolated Next.js test server did not become ready. ${serverOutput.slice(-2_000)}`)),
      120_000,
    );
    serverProcess.once("exit", () => {
      clearTimeout(timeout);
      reject(new Error("The isolated Next.js test server stopped before becoming ready.\nServer Output:\n" + serverOutput));
    });
    serverProcess.on("message", (message) => {
      if (message === "ready") {
        clearTimeout(timeout);
        resolve();
      } else if (message === "failed") {
        clearTimeout(timeout);
        reject(new Error(`The isolated Next.js test server failed during startup. ${serverOutput.slice(-2_000)}`));
      }
    });
  });
}

describe.sequential("Admin route HTTP authorization boundaries", () => {
  beforeAll(async () => {
    temporaryDirectory = await mkdtemp(path.join(tmpdir(), "bscan-admin-http-test-"));
    databasePath = path.join(temporaryDirectory, "admin-http.test.db");
    await applyMigrations(databasePath);
    const port = await availablePort();
    baseURL = `http://127.0.0.1:${port}`;
    prisma = createPrismaClient(`file:${databasePath.replaceAll("\\", "/")}`);

    serverProcess = spawn(
      process.execPath,
      ["src/test/next-http-server.mjs"],
      {
        cwd: path.resolve("."),
        env: {
          ...process.env,
          NODE_ENV: "development",
          NEXT_TELEMETRY_DISABLED: "1",
          DATABASE_URL: `file:${databasePath.replaceAll("\\", "/")}`,
          BETTER_AUTH_URL: baseURL,
          BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
          BSCAN_TEST_SERVER_PORT: String(port),
        },
        stdio: ["ignore", "pipe", "pipe", "ipc"],
      },
    );
    serverProcess.stdout?.on("data", (chunk) => {
      serverOutput = `${serverOutput}${String(chunk)}`.slice(-10_000);
    });
    serverProcess.stderr?.on("data", (chunk) => {
      serverOutput = `${serverOutput}${String(chunk)}`.slice(-10_000);
    });

    await waitForServer();
  }, 150_000);

  afterAll(async () => {
    if (serverProcess && serverProcess.exitCode === null) {
      serverProcess.send?.("shutdown");
      await new Promise<void>((resolve) => {
        const timeout = setTimeout(() => {
          serverProcess.kill("SIGTERM");
          resolve();
        }, 15_000);
        serverProcess.once("exit", () => {
          clearTimeout(timeout);
          resolve();
        });
      });
    }
    await prisma?.$disconnect();
    if (temporaryDirectory) {
      await rm(temporaryDirectory, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    }
  }, 60_000);

  const TEST_PASSWORD = "SafePassword123!";
  const cookieCache = new Map<string, string>();

  /**
   * Creates the User and credential Account rows exactly as Better Auth's
   * sign-up endpoint would (issuer "local:credential", Argon2id hash), then
   * signs in through the real endpoint to obtain the session cookie. Sessions
   * are cached per email so the whole suite stays within the process-local
   * sign-in rate limit that remains enabled on the isolated test server.
   */
  async function getCookieForUser(email: string, role: UserRole, status: UserStatus = "ACTIVE") {
    const cached = cookieCache.get(email);
    if (cached && status === "ACTIVE") {
      return cached;
    }

    const { hashPassword } = await import("@/lib/auth/password");

    const userId = `fixture-${email.split("@")[0]}`;
    await prisma.user.upsert({
      where: { id: userId },
      update: { role, status },
      create: {
        id: userId,
        email,
        displayName: "Fictional Test User",
        role,
        status,
        privacyNoticeAcknowledged: true,
      },
    });

    const existingAccount = await prisma.account.findFirst({
      where: { providerId: "credential", accountId: userId },
      select: { id: true },
    });
    if (!existingAccount) {
      await prisma.account.create({
        data: {
          // In Better Auth 1.7 the credential account's accountId is the user ID.
          accountId: userId,
          providerId: "credential",
          issuer: "local:credential",
          userId,
          password: await hashPassword(TEST_PASSWORD),
        },
      });
    }

    const signIn = await fetch(`${baseURL}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: baseURL, "Sec-Fetch-Site": "same-origin" },
      body: JSON.stringify({ email, password: TEST_PASSWORD }),
    });
    if (!signIn.ok) {
      throw new Error(`Sign-in failed for ${email}: ${await signIn.text()}`);
    }
    const cookie = signIn.headers.get("set-cookie")?.split(";", 1)[0] ?? "";
    cookieCache.set(email, cookie);
    return cookie;
  }

  it("guests are redirected to sign-in instead of entering administration", async () => {
    for (const route of ["/admin", "/admin/organizations", "/admin/services", "/admin/opportunities"]) {
      const res = await fetch(`${baseURL}${route}`, { redirect: "manual" });
      expect(res.status).toBeGreaterThanOrEqual(300);
      expect(res.status).toBeLessThan(400);
      expect(res.headers.get("location")).toContain("/sign-in");
    }
  });

  it("BSCAN_ADMIN reaches the administration routes with HTTP 200", async () => {
    const cookie = await getCookieForUser("admin-http@example.com", "BSCAN_ADMIN");
    for (const route of ["/admin", "/admin/organizations", "/admin/services", "/admin/opportunities"]) {
      const res = await fetch(`${baseURL}${route}`, { headers: { Cookie: cookie }, redirect: "manual" });
      expect(res.status).toBe(200);
      const html = await res.text();
      expect(html).toContain("Administration");
    }
  }, 60_000);

  it.each(["PWD_USER", "REFERRAL_OFFICER", "ORGANIZATION_REPRESENTATIVE"] as const)(
    "%s receives a genuine HTTP 403 on every administration route",
    async (role) => {
      const cookie = await getCookieForUser(`${role.toLowerCase()}-http@example.com`, role);
      for (const route of ["/admin", "/admin/organizations", "/admin/organizations/new", "/admin/services", "/admin/opportunities"]) {
        const res = await fetch(`${baseURL}${route}`, { headers: { Cookie: cookie }, redirect: "manual" });
        expect(res.status).toBe(403);
        const html = await res.text();
        expect(html).toMatch(/do not have permission/i);
      }
    },
    90_000,
  );

  it("hides administration navigation from unauthorized roles while remaining visible to admins", async () => {
    const pwdCookie = await getCookieForUser("pwd-nav@example.com", "PWD_USER");
    const pwdHtml = await (await fetch(`${baseURL}/profile`, { headers: { Cookie: pwdCookie } })).text();
    expect(pwdHtml).not.toContain('href="/admin"');
    expect(pwdHtml).not.toContain('href="/admin/organizations"');

    // Reuses the cached admin session created by the earlier 200 test.
    const adminCookie = await getCookieForUser("admin-http@example.com", "BSCAN_ADMIN");
    const adminHtml = await (await fetch(`${baseURL}/admin`, { headers: { Cookie: adminCookie } })).text();
    expect(adminHtml).toContain('href="/admin/organizations"');
  }, 90_000);
});
