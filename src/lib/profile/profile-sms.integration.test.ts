import { describe, it, expect, beforeEach, beforeAll, afterAll, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { setupIsolatedDatabase, teardownIsolatedDatabase } from "@/test/isolated-db";

let prisma: PrismaClient;
vi.mock("@/lib/db", () => ({
  get db() { return prisma; }
}));
import { updatePersonalInfo, updateNotificationPreferences, ProfileValidationError } from "./profile-service";
import * as auth from "@/lib/auth/authorization";

vi.mock("@/lib/auth/authorization", () => ({
  requireRole: vi.fn(),
}));

describe("Profile SMS and Phone Consistency", () => {
  const testUserId = "test-sms-user";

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
        displayName: "SMS Tester",
        email: "sms@bscan.test",
        role: "PWD_USER",
      }
    });

    vi.mocked(auth.requireRole).mockResolvedValue({
      id: testUserId,
      email: "sms@bscan.test",
      displayName: "SMS Tester",
      role: "PWD_USER",
      status: "ACTIVE",
    });
  });

  it("prevents enabling SMS without a usable phone number", async () => {
    await updatePersonalInfo({
      updatedAt: "NEW_PROFILE",
      displayName: "Test",
      phone: null,
      preferredLanguage: "en",
      preferredContactMethod: null,
    });

    await expect(updateNotificationPreferences({
      updatedAt: "NEW_NOTIFICATION_PREFERENCES",
      smsEnabled: true,
      emailEnabled: false,
      inAppEnabled: true,
      referralUpdates: true,
      applicationUpdates: true,
      potentialMatches: true,
      opportunityDeadlines: true,
    })).rejects.toThrow(ProfileValidationError);
  });

  it("allows enabling SMS when a usable normalized phone exists", async () => {
    await updatePersonalInfo({
      updatedAt: "NEW_PROFILE",
      displayName: "Test",
      phone: "+8801712345678",
      preferredLanguage: "en",
      preferredContactMethod: null,
    });

    await expect(updateNotificationPreferences({
      updatedAt: "NEW_NOTIFICATION_PREFERENCES",
      smsEnabled: true,
      emailEnabled: false,
      inAppEnabled: true,
      referralUpdates: true,
      applicationUpdates: true,
      potentialMatches: true,
      opportunityDeadlines: true,
    })).resolves.toBeDefined();
  });

  it("automatically disables SMS when phone is cleared", async () => {
    // 1. Create with phone
    const profile1 = await updatePersonalInfo({
      updatedAt: "NEW_PROFILE",
      displayName: "Test",
      phone: "+8801712345678",
      preferredLanguage: "en",
      preferredContactMethod: null,
    });

    // 2. Enable SMS
    await updateNotificationPreferences({
      updatedAt: "NEW_NOTIFICATION_PREFERENCES",
      smsEnabled: true,
      emailEnabled: false,
      inAppEnabled: true,
      referralUpdates: true,
      applicationUpdates: true,
      potentialMatches: true,
      opportunityDeadlines: true,
    });

    // 3. Clear phone
    await updatePersonalInfo({
      updatedAt: profile1.updatedAt.toISOString(),
      displayName: "Test",
      phone: null,
      preferredLanguage: "en",
      preferredContactMethod: null,
    });

    // 4. Verify SMS is disabled
    const prefs = await prisma.notificationPreference.findUnique({ where: { userId: testUserId } });
    expect(prefs?.smsEnabled).toBe(false);
  });
});
