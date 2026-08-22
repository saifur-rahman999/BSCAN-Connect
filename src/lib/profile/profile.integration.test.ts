import { describe, it, expect, beforeEach, beforeAll, afterAll, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { setupIsolatedDatabase, teardownIsolatedDatabase } from "@/test/isolated-db";

let prisma: PrismaClient;
vi.mock("@/lib/db", () => ({
  get db() { return prisma; }
}));
import { updatePersonalInfo, ConcurrencyError } from "./profile-service";
import * as auth from "@/lib/auth/authorization";

// Mock the authorization module
vi.mock("@/lib/auth/authorization", () => ({
  requireRole: vi.fn(),
  requireUser: vi.fn(),
}));

describe("Profile Service Integration", () => {
  const testUserId = "test-pwd-user";
  const testEmail = "testpwd@bscan.test";

  beforeAll(async () => {
    const setup = await setupIsolatedDatabase();
    prisma = setup.prisma;
  });

  

  beforeEach(async () => {
    vi.resetAllMocks();
    
    // Create a temporary user in the isolated DB for tests
    // Ensure we delete first to keep idempotency
    await prisma.user.deleteMany({ where: { id: testUserId } });
    
    await prisma.user.create({
      data: {
        id: testUserId,
        displayName: "Test User",
        email: testEmail,
        role: "PWD_USER",
        status: "ACTIVE",
        privacyNoticeAcknowledged: true,
      }
    });
    
    // Mock requireRole to return our test user
    vi.mocked(auth.requireRole).mockResolvedValue({
      id: testUserId,
      email: testEmail,
      displayName: "Test User",
      role: "PWD_USER",
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);
  });

  it("should create a new user profile on first update", async () => {
    const data = {
      updatedAt: "NEW_PROFILE", // No updated at for first update
      displayName: "Updated Name",
      phone: "01700000000",
      preferredLanguage: "bn",
      preferredContactMethod: "PHONE",
    };

    const updated = await updatePersonalInfo(data);
    
    expect(updated).toBeDefined();
    expect(updated.userId).toBe(testUserId);
    expect(updated.phone).toBe("+8801700000000");
    expect(updated.preferredLanguage).toBe("bn");

    // Verify audit log
    const auditLogs = await prisma.auditLog.findMany({
      where: { actorId: testUserId, entityType: "USER_PROFILE" }
    });
    expect(auditLogs.length).toBeGreaterThan(0);
    expect(auditLogs[0].action).toBe("UPDATE");
  });

  it("should enforce optimistic concurrency checking", async () => {
    // 1. Create initial profile
    const p1 = await updatePersonalInfo({
      updatedAt: "NEW_PROFILE",
      displayName: "V1",
      phone: "01711111111",
      preferredLanguage: "en",
      preferredContactMethod: "PHONE",
    });

    // 2. Try to update with wrong timestamp
    const wrongTime = new Date(p1.updatedAt.getTime() - 1000).toISOString();
    
    const updatePromise = updatePersonalInfo({
      updatedAt: wrongTime,
      displayName: "V2",
      phone: "01722222222",
      preferredLanguage: "en",
      preferredContactMethod: "PHONE",
    });

    await expect(updatePromise).rejects.toThrow(ConcurrencyError);
  });
});



