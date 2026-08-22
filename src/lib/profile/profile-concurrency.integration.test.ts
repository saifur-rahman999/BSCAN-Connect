import { describe, it, expect, beforeEach, beforeAll, afterAll, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { setupIsolatedDatabase, teardownIsolatedDatabase } from "@/test/isolated-db";

let prisma: PrismaClient;
vi.mock("@/lib/db", () => ({
  get db() { return prisma; }
}));
import { updatePersonalInfo, ConcurrencyError } from "./profile-service";
import * as auth from "@/lib/auth/authorization";

vi.mock("@/lib/auth/authorization", () => ({
  requireRole: vi.fn(),
}));

describe("Profile Concurrency", () => {
  const testUserId = "test-concurrent-user";

  beforeAll(async () => {
    const setup = await setupIsolatedDatabase();
    prisma = setup.prisma;
  });

  afterAll(async () => {
    await teardownIsolatedDatabase(prisma);
  });

  beforeEach(async () => {
    vi.resetAllMocks();
    await prisma.user.deleteMany({ where: { id: testUserId } });
    
    await prisma.user.create({
      data: {
        id: testUserId,
        displayName: "Concurrency Tester",
        email: "concurrent@bscan.test",
        role: "PWD_USER",
      }
    });

    vi.mocked(auth.requireRole).mockResolvedValue({
      id: testUserId,
      email: "concurrent@bscan.test",
      displayName: "Concurrency Tester",
      role: "PWD_USER",
      status: "ACTIVE",
    });
  });

  it("handles simultaneous first-profile creation safely", async () => {
    const data = {
      updatedAt: "NEW_PROFILE",
      displayName: "Test",
      phone: "+8801712345678",
      preferredLanguage: "en",
      preferredContactMethod: null,
    };

    // Simulate two concurrent creation requests
    const promises = [
      updatePersonalInfo(data),
      updatePersonalInfo(data),
    ];

    const results = await Promise.allSettled(promises);
    
    const successes = results.filter(r => r.status === "fulfilled");
    const failures = results.filter(r => r.status === "rejected");

    // Exactly one should succeed, exactly one should fail with ConcurrencyError
    expect(successes.length).toBe(1);
    expect(failures.length).toBe(1);

    if (failures[0].status === "rejected") {
      expect(failures[0].reason).toBeInstanceOf(ConcurrencyError);
    }
  });

  it("rejects malformed, empty, arbitrary, and wrong-sentinel tokens as schema errors", async () => {
    const invalidTokens = ["", "MALFORMED_TIMESTAMP", "123", "NEW_NOTIFICATION_PREFERENCES"];
    
    for (const token of invalidTokens) {
      await expect(updatePersonalInfo({
        updatedAt: token,
        displayName: "Test",
        phone: null,
        preferredLanguage: "en",
        preferredContactMethod: null,
      })).rejects.toThrow();
    }
  });

  it("handles stale updates correctly", async () => {
    // Create initial profile
    const initialProfile = await updatePersonalInfo({
      updatedAt: "NEW_PROFILE",
      displayName: "Test",
      phone: "+8801712345678",
      preferredLanguage: "en",
      preferredContactMethod: null,
    });

    // Valid update
    await updatePersonalInfo({
      updatedAt: initialProfile.updatedAt.toISOString(),
      displayName: "Test 2",
      phone: "+8801712345678",
      preferredLanguage: "en",
      preferredContactMethod: null,
    });

    // Stale update using the old token
    await expect(updatePersonalInfo({
      updatedAt: initialProfile.updatedAt.toISOString(),
      displayName: "Test 3",
      phone: "+8801712345678",
      preferredLanguage: "en",
      preferredContactMethod: null,
    })).rejects.toThrow(ConcurrencyError);
  });
});





