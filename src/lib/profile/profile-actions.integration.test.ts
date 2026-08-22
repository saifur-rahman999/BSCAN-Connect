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
      reject(new Error("The isolated Next.js test server stopped before becoming ready.\\nServer Output:\\n" + serverOutput));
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

describe.sequential("Profile Actions HTTP Boundaries", () => {
  beforeAll(async () => {
    temporaryDirectory = await mkdtemp(path.join(tmpdir(), "bscan-profile-http-test-"));
    databasePath = path.join(temporaryDirectory, "profile-http.test.db");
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

  async function getCookieForUser(email: string, role: import("@/generated/prisma/client").UserRole, status: import("@/generated/prisma/client").UserStatus = "ACTIVE") {
    // Register
    const res = await fetch(`${baseURL}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Origin": baseURL, "Sec-Fetch-Site": "same-origin" },
      body: JSON.stringify({
        name: "Test User",
        email,
        password: "SafePassword123!",
        passwordConfirmation: "SafePassword123!",
        privacyNoticeAcknowledged: true,
      })
    });
    if (!res.ok) {
      throw new Error(`Registration failed: ${await res.text()}`);
    }
    
    // Update role/status via DB directly
    await prisma.user.update({
      where: { email },
      data: { role, status }
    });

    // Sign in to get cookie
    const signIn = await fetch(`${baseURL}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Origin": baseURL, "Sec-Fetch-Site": "same-origin" },
      body: JSON.stringify({ email, password: "SafePassword123!" })
    });
    return signIn.headers.get("set-cookie")?.split(";", 1)[0] ?? "";
  }

  it("Guest receives sign-in redirect", async () => {
    const formData = new URLSearchParams();
    formData.append("updatedAt", "NEW_PROFILE");
    formData.append("displayName", "Guest Name");

    // Send POST directly to the page which acts as the server action endpoint 
    // when JS is disabled (Next.js automatically routes this to the server action if the action id matches, 
    // but without the ID it acts as a normal POST. Wait, standard POST without action ID might not hit the action.
    // However, guest GET will definitely redirect. Let's test GET.
    const res = await fetch(`${baseURL}/profile/edit/personal`, { redirect: "manual" });
    
    expect(res.status).toBeGreaterThanOrEqual(300);
    expect(res.status).toBeLessThan(400);
    expect(res.headers.get("location")).toContain("/sign-in");
  });

  it("BSCAN_ADMIN receives genuine HTTP 403", async () => {
    const cookie = await getCookieForUser("admin@example.com", "BSCAN_ADMIN");
    const res = await fetch(`${baseURL}/profile/edit/personal`, { 
      headers: { Cookie: cookie },
      redirect: "manual" 
    });
    
    expect(res.status).toBe(403);
    const html = await res.text();
    expect(html).toContain("You do not have permission to view this page");
    expect(html).not.toContain('href="/profile"');
  });

  it("Inactive PWD_USER is denied", async () => {
    const cookie = await getCookieForUser("inactive@example.com", "PWD_USER", "SUSPENDED");
    const res = await fetch(`${baseURL}/profile/edit/personal`, { 
      headers: { Cookie: cookie },
      redirect: "manual" 
    });
    
    // Inactive users should be blocked by layout or authorization
    expect(res.status).not.toBe(200);
  });
});




