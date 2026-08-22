// @vitest-environment node

import { randomBytes } from "node:crypto";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

import Database from "better-sqlite3";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import type { PrismaClient } from "@/generated/prisma/client";
import { loadActiveUserById } from "@/lib/auth/active-user";
import { createBscanAuth } from "@/lib/auth/auth-config";
import { createRestrictedAuthHandler } from "@/lib/auth/auth-route";
import {
  GENERIC_INVALID_CREDENTIALS_MESSAGE,
  PRIVACY_NOTICE_VERSION,
} from "@/lib/auth/constants";
import { verifyPassword } from "@/lib/auth/password";
import { createPrismaClient } from "@/lib/prisma-client";

const baseURL = "http://localhost:3000";
const password = "fictional-passphrase-123";
const registrationBody = {
  name: "Fictional Student",
  email: "student@example.invalid",
  password,
  passwordConfirmation: password,
  privacyNoticeAcknowledged: true,
};

let temporaryDirectory: string;
let databaseUrl: string;
let prisma: PrismaClient;
let auth: ReturnType<typeof createBscanAuth>;

async function applyCommittedMigrations(databasePath: string) {
  const sqlite = new Database(databasePath);
  const migrationsRoot = path.resolve("prisma/migrations");
  const directories = (await readdir(migrationsRoot, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  try {
    for (const directory of directories) {
      const sql = await readFile(
        path.join(migrationsRoot, directory, "migration.sql"),
        "utf8",
      );
      sqlite.exec(sql);
    }
  } finally {
    sqlite.close();
  }
}

function rawRequest(
  authInstance: ReturnType<typeof createBscanAuth>,
  route: string,
  body?: Record<string, unknown>,
  cookie?: string,
) {
  const headers = new Headers({
    Origin: baseURL,
    "Sec-Fetch-Site": "same-origin",
  });

  if (body) {
    headers.set("Content-Type", "application/json");
  }
  if (cookie) {
    headers.set("Cookie", cookie);
  }

  return authInstance.handler(
    new Request(`${baseURL}/api/auth${route}`, {
      method: body ? "POST" : "GET",
      headers,
      body: body ? JSON.stringify(body) : undefined,
    }),
  );
}

function request(
  authInstance: ReturnType<typeof createBscanAuth>,
  route: string,
  body?: Record<string, unknown>,
  cookie?: string,
) {
  const restrictedHandler = createRestrictedAuthHandler(authInstance.handler);
  const headers = new Headers({
    Origin: baseURL,
    "Sec-Fetch-Site": "same-origin",
  });

  if (body) {
    headers.set("Content-Type", "application/json");
  }
  if (cookie) {
    headers.set("Cookie", cookie);
  }

  return restrictedHandler(
    new Request(`${baseURL}/api/auth${route}`, {
      method: body ? "POST" : "GET",
      headers,
      body: body ? JSON.stringify(body) : undefined,
    }),
  );
}

function cookiePair(response: Response) {
  return response.headers.get("set-cookie")?.split(";", 1)[0];
}

function publicShape(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(publicShape);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, nestedValue]) => [key, publicShape(nestedValue)]),
    );
  }
  return value === null ? "null" : typeof value;
}

async function register(body: Record<string, unknown> = registrationBody) {
  return request(auth, "/sign-up/email", body);
}

async function signIn(
  email = registrationBody.email,
  suppliedPassword = password,
  authInstance = auth,
) {
  return request(authInstance, "/sign-in/email", {
    email,
    password: suppliedPassword,
  });
}

describe.sequential("Better Auth credential integration", () => {
  beforeAll(async () => {
    temporaryDirectory = await mkdtemp(path.join(tmpdir(), "bscan-auth-test-"));
    const databasePath = path.join(temporaryDirectory, "auth.test.db");
    databaseUrl = `file:${databasePath.replaceAll("\\", "/")}`;
    await applyCommittedMigrations(databasePath);
    prisma = createPrismaClient(databaseUrl);
    auth = createBscanAuth({
      prisma,
      secret: randomBytes(32).toString("hex"),
      baseURL,
      isProduction: false,
      enableRateLimit: false,
    });
  });

  afterEach(async () => {
    await prisma.session.deleteMany();
    await prisma.account.deleteMany();
    await prisma.verification.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await rm(temporaryDirectory, { recursive: true, force: true });
  });

  it("registers a normalized PWD user, stamps acknowledgment, and stores only an Argon2id hash", async () => {
    const response = await register({
      ...registrationBody,
      email: "  Student@Example.Invalid  ",
      role: "BSCAN_ADMIN",
      status: "DEACTIVATED",
      permissions: ["user:manage"],
      isAdmin: true,
      image: "https://example.invalid/avatar.png",
      callbackURL: "/profile",
      createdAt: "2000-01-01T00:00:00.000Z",
      unknownProperty: "discard me",
    });

    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toBeNull();

    const user = await prisma.user.findUniqueOrThrow({
      where: { email: registrationBody.email },
    });
    const account = await prisma.account.findFirstOrThrow({
      where: { userId: user.id, providerId: "credential" },
    });

    expect(user.displayName).toBe(registrationBody.name);
    expect(user.role).toBe("PWD_USER");
    expect(user.status).toBe("ACTIVE");
    expect(user.image).toBeNull();
    expect(user.privacyNoticeAcknowledged).toBe(true);
    expect(user.privacyNoticeAcknowledgedAt).toBeInstanceOf(Date);
    expect(user.privacyNoticeVersion).toBe(PRIVACY_NOTICE_VERSION);
    expect(account.password).not.toBe(password);
    expect(account.password).toMatch(/^\$argon2id\$/);
    expect(
      await verifyPassword({ hash: account.password ?? "", password }),
    ).toBe(true);
    expect(
      await verifyPassword({ hash: account.password ?? "", password: "wrong-password" }),
    ).toBe(false);
    expect(await prisma.session.count()).toBe(0);
  });

  it("rolls back the complete registration when credential Account creation fails", async () => {
    const sqlite = new Database(databaseUrl.slice("file:".length));
    try {
      sqlite.exec(`
        CREATE TRIGGER "fail_credential_account"
        BEFORE INSERT ON "Account"
        BEGIN
          SELECT RAISE(ABORT, 'controlled account failure');
        END;
      `);
    } finally {
      sqlite.close();
    }

    const response = await register();

    const cleanup = new Database(databaseUrl.slice("file:".length));
    try {
      cleanup.exec(`DROP TRIGGER "fail_credential_account";`);
    } finally {
      cleanup.close();
    }

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(await prisma.user.count()).toBe(0);
    expect(await prisma.userProfile.count()).toBe(0);
    expect(await prisma.account.count()).toBe(0);
    expect(await prisma.session.count()).toBe(0);
  });

  it("rejects weak, invalid, mismatched, and unacknowledged registrations", async () => {
    const cases = [
      { ...registrationBody, password: "too-short", passwordConfirmation: "too-short" },
      { ...registrationBody, email: "not-an-email" },
      { ...registrationBody, passwordConfirmation: "different-password-123" },
      { ...registrationBody, privacyNoticeAcknowledged: false },
    ];

    for (const body of cases) {
      const response = await register(body);
      expect(response.status).toBe(400);
    }

    expect(await prisma.user.count()).toBe(0);
    expect(await prisma.account.count()).toBe(0);
  });

  it("rejects an external signup callback before registration", async () => {
    const response = await register({
      ...registrationBody,
      callbackURL: "https://attacker.example/",
    });

    expect(response.status).toBe(403);
    expect(await prisma.user.count()).toBe(0);
    expect(await prisma.account.count()).toBe(0);
  });

  it("returns the same public response shape for a new and case-insensitive duplicate email", async () => {
    const createdResponse = await register();
    const createdBody = await createdResponse.json();
    const duplicateResponse = await register({
      ...registrationBody,
      email: " STUDENT@EXAMPLE.INVALID ",
    });
    const duplicateBody = await duplicateResponse.json();

    expect(duplicateResponse.status).toBe(createdResponse.status);
    expect(publicShape(duplicateBody)).toEqual(publicShape(createdBody));
    expect(duplicateBody.token).toBeNull();
    expect(duplicateResponse.headers.get("set-cookie")).toBeNull();
    expect(await prisma.user.count()).toBe(1);
    expect(await prisma.account.count()).toBe(1);

    const serialized = JSON.stringify(duplicateBody);
    for (const privateField of [
      "role",
      "status",
      "permission",
      "privacyNoticeAcknowledged",
      "privacyNoticeAcknowledgedAt",
      "privacyNoticeVersion",
      "password",
    ]) {
      expect(serialized).not.toContain(privateField);
    }
  });

  it("signs in an active user with an HttpOnly local-development cookie", async () => {
    await register();
    const response = await signIn();
    const setCookie = response.headers.get("set-cookie") ?? "";

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true });
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    expect(setCookie).toMatch(/Path=\//i);
    expect(setCookie).not.toMatch(/;\s*Secure/i);
    expect(await prisma.session.count()).toBe(1);
  });

  it("does not expose unused Better Auth mutation endpoints to any role or session state", async () => {
    for (const path of [
      "/update-user",
      "/change-password",
      "/delete-user",
      "/get-session",
      "/list-sessions",
    ]) {
      expect((await request(auth, path, { name: "Changed" })).status).toBe(404);
    }

    const wrongMethod = await request(auth, "/sign-in/email");
    expect(wrongMethod.status).toBe(405);
    expect(wrongMethod.headers.get("allow")).toBe("POST");

    await register();
    const user = await prisma.user.findUniqueOrThrow({
      where: { email: registrationBody.email },
    });
    const signInResponse = await signIn();
    const cookie = cookiePair(signInResponse);
    expect(cookie).toBeTruthy();

    for (const role of [
      "PWD_USER",
      "REFERRAL_OFFICER",
      "ORGANIZATION_REPRESENTATIVE",
      "BSCAN_ADMIN",
    ] as const) {
      await prisma.user.update({ where: { id: user.id }, data: { role, status: "ACTIVE" } });
      expect(
        (await request(auth, "/update-user", { name: "Changed" }, cookie)).status,
      ).toBe(404);
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { status: "DEACTIVATED" },
    });
    expect(
      (await request(auth, "/update-user", { name: "Changed" }, cookie)).status,
    ).toBe(404);

    const unchanged = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(unchanged.displayName).toBe(registrationBody.name);
    expect(unchanged.privacyNoticeAcknowledged).toBe(true);
    expect(unchanged.privacyNoticeVersion).toBe(PRIVACY_NOTICE_VERSION);
    expect(unchanged.privacyNoticeAcknowledgedAt).toBeInstanceOf(Date);
  });

  it("defensively blocks consent mutation through a direct Better Auth update call", async () => {
    await register();
    const user = await prisma.user.findUniqueOrThrow({
      where: { email: registrationBody.email },
    });
    const cookie = cookiePair(await signIn());
    const before = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });

    const response = await rawRequest(
      auth,
      "/update-user",
      { privacyNoticeAcknowledged: true },
      cookie,
    );
    const after = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });

    expect(response.status).toBe(400);
    expect(after.privacyNoticeAcknowledged).toBe(before.privacyNoticeAcknowledged);
    expect(after.privacyNoticeVersion).toBe(before.privacyNoticeVersion);
    expect(after.privacyNoticeAcknowledgedAt).toEqual(before.privacyNoticeAcknowledgedAt);
  });

  it("gives inactive users the generic credentials response without a cookie or session row", async () => {
    await register();
    await prisma.user.update({
      where: { email: registrationBody.email },
      data: { status: "SUSPENDED" },
    });

    const inactiveResponse = await signIn();
    const inactiveBody = await inactiveResponse.json();
    const wrongPasswordResponse = await signIn(
      registrationBody.email,
      "wrong-password-value",
    );
    const wrongPasswordBody = await wrongPasswordResponse.json();

    expect(inactiveResponse.status).toBe(401);
    expect(inactiveBody).toEqual(wrongPasswordBody);
    expect(inactiveBody.message).toBe(GENERIC_INVALID_CREDENTIALS_MESSAGE);
    expect(inactiveResponse.headers.get("set-cookie")).toBeNull();
    expect(await prisma.session.count()).toBe(0);
  });

  it("makes an existing session unusable after the canonical user becomes inactive", async () => {
    await register();
    const user = await prisma.user.findUniqueOrThrow({
      where: { email: registrationBody.email },
    });
    const signInResponse = await signIn();
    const cookie = cookiePair(signInResponse);

    expect(cookie).toBeTruthy();
    expect(await loadActiveUserById(user.id, prisma)).not.toBeNull();

    await prisma.user.update({
      where: { id: user.id },
      data: { status: "DEACTIVATED" },
    });

    const sessionResponse = await request(auth, "/get-session", undefined, cookie);
    const protectedPageCheck = await loadActiveUserById(user.id, prisma);
    const protectedActionCheck = await loadActiveUserById(user.id, prisma);
    expect(sessionResponse.status).toBe(404);
    expect(protectedPageCheck).toBeNull();
    expect(protectedActionCheck).toBeNull();
    expect(await prisma.session.count()).toBe(1);
  });

  it("allows an inactive session to sign out and clears the stale cookie", async () => {
    await register();
    const user = await prisma.user.findUniqueOrThrow({
      where: { email: registrationBody.email },
    });
    const cookie = cookiePair(await signIn());
    await prisma.user.update({
      where: { id: user.id },
      data: { status: "SUSPENDED" },
    });

    const response = await request(auth, "/sign-out", {}, cookie);
    const setCookie = response.headers.get("set-cookie") ?? "";

    expect(response.status).toBe(200);
    expect(setCookie).toMatch(/Max-Age=0/i);
    expect(await prisma.session.count()).toBe(0);
  });

  it("revokes the current session and clears its cookie on sign-out", async () => {
    await register();
    const signInResponse = await signIn();
    const cookie = cookiePair(signInResponse);
    expect(cookie).toBeTruthy();

    const signOutResponse = await request(auth, "/sign-out", {}, cookie);
    const setCookie = signOutResponse.headers.get("set-cookie") ?? "";

    expect(signOutResponse.status).toBe(200);
    expect(await prisma.session.count()).toBe(0);
    expect(setCookie).toMatch(/Max-Age=0/i);
  });

  it("adds Secure only in production cookie configuration", async () => {
    await register();
    const productionAuth = createBscanAuth({
      prisma,
      secret: randomBytes(32).toString("hex"),
      baseURL,
      isProduction: true,
      enableRateLimit: false,
    });
    const response = await signIn(
      registrationBody.email,
      password,
      productionAuth,
    );
    const setCookie = response.headers.get("set-cookie") ?? "";

    expect(response.status).toBe(200);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
    expect(setCookie).toMatch(/Path=\//i);
    expect(setCookie).toMatch(/;\s*Secure/i);
  });
});
