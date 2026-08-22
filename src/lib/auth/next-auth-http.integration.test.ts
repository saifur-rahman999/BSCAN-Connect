// @vitest-environment node

import { randomBytes } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";

import Database from "better-sqlite3";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { PrismaClient } from "@/generated/prisma/client";
import { createPrismaClient } from "@/lib/prisma-client";

const password = "fictional-http-password-123";
const email = "http-user@example.invalid";

let temporaryDirectory: string;
let databasePath: string;
let baseURL: string;
let serverProcess: ChildProcess;
let prisma: PrismaClient;
let cookie: string;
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
      reject(new Error("The isolated Next.js test server stopped before becoming ready."));
    });
    serverProcess.on("message", (message) => {
      if (message === "ready") {
        clearTimeout(timeout);
        resolve();
      } else if (message === "failed") {
        clearTimeout(timeout);
        reject(
          new Error(
            `The isolated Next.js test server failed during startup. ${serverOutput.slice(-2_000)}`,
          ),
        );
      }
    });
  });
}

function authPost(route: string, body: Record<string, unknown>, sessionCookie?: string) {
  const headers = new Headers({
    "Content-Type": "application/json",
    Origin: baseURL,
    "Sec-Fetch-Site": "same-origin",
  });
  if (sessionCookie) headers.set("Cookie", sessionCookie);

  return fetch(`${baseURL}/api/auth${route}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

describe.sequential("Next.js HTTP authentication and authorization", () => {
  beforeAll(async () => {
    temporaryDirectory = await mkdtemp(path.join(tmpdir(), "bscan-next-http-test-"));
    databasePath = path.join(temporaryDirectory, "next-http.test.db");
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

    const registration = await authPost("/sign-up/email", {
      name: "Fictional HTTP User",
      email,
      password,
      passwordConfirmation: password,
      privacyNoticeAcknowledged: true,
    });
    expect(registration.status).toBe(200);

    const signIn = await authPost("/sign-in/email", { email, password });
    expect(signIn.status).toBe(200);
    expect(await signIn.json()).toEqual({ success: true });
    expect(signIn.headers.get("set-cookie")).toMatch(/HttpOnly/i);
    cookie = signIn.headers.get("set-cookie")?.split(";", 1)[0] ?? "";
    expect(cookie).toBeTruthy();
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
      await rm(temporaryDirectory, {
        recursive: true,
        force: true,
        maxRetries: 10,
        retryDelay: 100,
      });
    }
  }, 60_000);

  it("uses real HTTP statuses for guest, non-admin, and administrator access", async () => {
    const guest = await fetch(`${baseURL}/admin`, { redirect: "manual" });
    expect(guest.status).toBeGreaterThanOrEqual(300);
    expect(guest.status).toBeLessThan(400);
    expect(guest.headers.get("location")).toContain("/sign-in?returnTo=%2Fadmin");

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    const profile = await fetch(`${baseURL}/profile`, { headers: { Cookie: cookie } });
    expect(profile.status).toBe(200);
    expect(await profile.text()).toContain("Fictional HTTP User");

    const pwdDenied = await fetch(`${baseURL}/admin`, { headers: { Cookie: cookie } });
    const pwdDeniedHtml = await pwdDenied.text();
    expect(pwdDenied.status).toBe(403);
    expect(pwdDeniedHtml).toContain("You do not have permission to view this page.");
    expect(pwdDeniedHtml).not.toContain("Welcome, Fictional HTTP User");

    await prisma.user.update({
      where: { id: user.id },
      data: { role: "REFERRAL_OFFICER" },
    });
    const staffDenied = await fetch(`${baseURL}/admin`, { headers: { Cookie: cookie } });
    expect(staffDenied.status).toBe(403);
    expect(await staffDenied.text()).not.toContain("Welcome, Fictional HTTP User");

    await prisma.user.update({
      where: { id: user.id },
      data: { role: "BSCAN_ADMIN" },
    });
    const adminAllowed = await fetch(`${baseURL}/admin`, { headers: { Cookie: cookie } });
    const adminAllowedHtml = await adminAllowed.text();
    expect(adminAllowed.status).toBe(200);
    expect(adminAllowedHtml).toContain("Fictional HTTP User");
    expect(adminAllowedHtml).toContain("Administration");
  }, 60_000);

  it("renders public pages safely and denies protected pages for a refresh-due inactive session", async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    const refreshDueExpiry = new Date(Date.now() + 5 * 24 * 60 * 60 * 1_000);
    await prisma.user.update({
      where: { id: user.id },
      data: { status: "SUSPENDED" },
    });
    await prisma.session.updateMany({
      where: { userId: user.id },
      data: { expiresAt: refreshDueExpiry },
    });

    const homepage = await fetch(`${baseURL}/`, { headers: { Cookie: cookie } });
    const homepageHtml = await homepage.text();
    expect(homepage.status).toBe(200);
    expect(homepageHtml).toContain("Your session is no longer active. Please sign in again.");
    expect(homepageHtml).not.toContain("Signed in as");
    expect(homepageHtml).not.toContain("Fictional HTTP User");
    expect(
      (await prisma.session.findFirstOrThrow({ where: { userId: user.id } })).expiresAt,
    ).toEqual(refreshDueExpiry);

    const profile = await fetch(`${baseURL}/profile`, {
      headers: { Cookie: cookie },
      redirect: "manual",
    });
    expect(profile.status).toBeGreaterThanOrEqual(300);
    expect(profile.status).toBeLessThan(400);
    expect(profile.headers.get("location")).toContain("/sign-in?returnTo=%2Fprofile");
  }, 60_000);

  it("lets the inactive session sign out and revokes the same database session", async () => {
    const response = await authPost("/sign-out", {}, cookie);
    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toMatch(/Max-Age=0/i);
    expect(await prisma.session.count()).toBe(0);

    const staleCookieHomepage = await fetch(`${baseURL}/`, {
      headers: { Cookie: cookie },
    });
    const staleCookieHtml = await staleCookieHomepage.text();
    expect(staleCookieHomepage.status).toBe(200);
    expect(staleCookieHtml).toContain(
      "Your session is no longer active. Please sign in again.",
    );
    expect(staleCookieHtml).not.toContain("Fictional HTTP User");
  });
});
