// @vitest-environment node

import { randomBytes } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";

import Database from "better-sqlite3";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { PrismaClient, UserRole } from "@/generated/prisma/client";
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

describe.sequential("Saved Items and public discovery HTTP boundaries", () => {
  beforeAll(async () => {
    temporaryDirectory = await mkdtemp(path.join(tmpdir(), "bscan-saved-http-test-"));
    databasePath = path.join(temporaryDirectory, "saved-http.test.db");
    await applyMigrations(databasePath);
    const port = await availablePort();
    baseURL = `http://127.0.0.1:${port}`;
    prisma = createPrismaClient(`file:${databasePath.replaceAll("\\", "/")}`);

    // Fictional publicly visible fixture content.
    await prisma.organization.create({
      data: {
        id: "http-org-1",
        name: "Fictional Demo Organization",
        slug: "fictional-demo-org",
        description: "A fictional organization for HTTP boundary tests.",
        status: "PUBLISHED",
        district: "Dhaka",
      },
    });
    await prisma.verificationRecord.create({
      data: {
        id: "v-http-org-1",
        organizationId: "http-org-1",
        status: "VERIFIED",
        verifiedAt: new Date(),
        nextReviewAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      },
    });
    await prisma.service.create({
      data: {
        id: "http-svc-1",
        organizationId: "http-org-1",
        title: "Fictional Demo Service",
        slug: "fictional-demo-service",
        summary: "A fictional demo service.",
        description: "Fictional description.",
        category: "SKILLS_TRAINING",
        deliveryMode: "REMOTE",
        status: "PUBLISHED",
      },
    });
    await prisma.verificationRecord.create({
      data: {
        id: "v-http-svc-1",
        serviceId: "http-svc-1",
        status: "VERIFIED",
        verifiedAt: new Date(),
        nextReviewAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      },
    });
    await prisma.service.create({
      data: {
        id: "http-svc-draft",
        organizationId: "http-org-1",
        title: "Fictional Draft Service",
        slug: "fictional-draft-service",
        summary: "Draft.",
        description: "Draft.",
        category: "OTHER",
        deliveryMode: "NOT_SPECIFIED",
        status: "DRAFT",
      },
    });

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

  async function getCookieForUser(email: string, role: UserRole) {
    const { hashPassword } = await import("@/lib/auth/password");
    const userId = `fixture-${email.split("@")[0]}`;
    await prisma.user.upsert({
      where: { id: userId },
      update: { role },
      create: {
        id: userId,
        email,
        displayName: "Fictional Test User",
        role,
        status: "ACTIVE",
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
    return signIn.headers.get("set-cookie")?.split(";", 1)[0] ?? "";
  }

  it("guests browsing public discovery see published records and organizations navigation", async () => {
    const supportHtml = await (await fetch(`${baseURL}/support`)).text();
    expect(supportHtml).toContain("Fictional Demo Service");
    expect(supportHtml).not.toContain("Fictional Draft Service");

    const orgHtml = await (await fetch(`${baseURL}/organizations/fictional-demo-org`)).text();
    expect(orgHtml).toContain("Sources and verification");

    const homeHtml = await (await fetch(`${baseURL}/`)).text();
    expect(homeHtml).toContain('href="/organizations"');
  }, 90_000);

  it("direct URLs to unavailable records return 404", async () => {
    const draftRes = await fetch(`${baseURL}/support/fictional-draft-service`);
    expect(draftRes.status).toBe(404);
    const missingRes = await fetch(`${baseURL}/support/does-not-exist`);
    expect(missingRes.status).toBe(404);
  }, 60_000);

  it("guests are redirected to sign-in from Saved Items", async () => {
    const res = await fetch(`${baseURL}/saved`, { redirect: "manual" });
    expect(res.status).toBeGreaterThanOrEqual(300);
    expect(res.status).toBeLessThan(400);
    expect(res.headers.get("location")).toContain("/sign-in");
  });

  it.each(["BSCAN_ADMIN", "REFERRAL_OFFICER", "ORGANIZATION_REPRESENTATIVE"] as const)(
    "%s receives a genuine HTTP 403 on Saved Items",
    async (role) => {
      const cookie = await getCookieForUser(`${role.toLowerCase()}-saved@example.com`, role);
      const res = await fetch(`${baseURL}/saved`, { headers: { Cookie: cookie }, redirect: "manual" });
      expect(res.status).toBe(403);
      const html = await res.text();
      expect(html).toMatch(/do not have permission/i);
    },
    120_000,
  );

  it("a PWD_USER reaches Saved Items with HTTP 200 and an empty-state list", async () => {
    const cookie = await getCookieForUser("pwd-saved@example.com", "PWD_USER");
    const res = await fetch(`${baseURL}/saved`, { headers: { Cookie: cookie } });
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain("Organizations (");
    expect(html).toContain("Services (");
    expect(html).toContain("Opportunities (");
    expect(html).toContain("No saved organizations yet.");
    expect(html).toContain("No saved services yet.");
    expect(html).toContain("No saved opportunities yet.");
  }, 60_000);

  it("public pages never expose internal verification notes or private contacts", async () => {
    await prisma.organizationContact.create({
      data: {
        id: "http-private-contact",
        organizationId: "http-org-1",
        name: "Private Fixture Person",
        email: "private@fixture.test",
        isPublic: false,
      },
    });
    await prisma.verificationRecord.create({
      data: {
        id: "v-http-notes",
        organizationId: "http-org-1",
        status: "REJECTED",
        internalNotes: "INTERNAL SECRET NOTE",
        nextReviewAt: null,
        createdAt: new Date(Date.now() - 60 * 60 * 1000),
      },
    });

    const orgHtml = await (await fetch(`${baseURL}/organizations/fictional-demo-org`)).text();
    expect(orgHtml).not.toContain("Private Fixture Person");
    expect(orgHtml).not.toContain("private@fixture.test");
    expect(orgHtml).not.toContain("INTERNAL SECRET NOTE");
  }, 60_000);
});
