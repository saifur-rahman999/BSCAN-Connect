import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { setupIsolatedDatabase, teardownIsolatedDatabase } from "@/test/isolated-db";

let prisma: PrismaClient;
vi.mock("@/lib/db", () => ({
  get db() {
    return prisma;
  },
}));

import * as auth from "@/lib/auth/authorization";

vi.mock("@/lib/auth/authorization", () => ({
  requireRole: vi.fn(),
  requireUser: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  forbidden: () => {
    const error = new Error("GENUINE_403_PERMISSION_DENIED") as Error & { digest?: string };
    error.digest = "NEXT_HTTP_ERROR_FALLBACK;403";
    throw error;
  },
  redirect: () => {
    throw new Error("REDIRECT_TO_SIGN_IN");
  },
}));

import { requireSavedItemsAccess } from "./authorization";
import {
  listSavedItemSummaries,
  removeSavedRecord,
  SavedTargetUnavailableError,
  saveRecord,
} from "./saved-service";

const FAR_FUTURE = new Date("2099-01-01T00:00:00.000Z");

let currentUser: { id: string };

function stubRequireRole() {
  return vi
    .mocked(auth.requireRole)
    .mockImplementation(async (roles: unknown) => {
      const allowed = Array.isArray(roles) ? roles : [roles];
      if (!allowed.includes("PWD_USER")) {
        throw new Error(`FORBIDDEN_ROLE:${String(allowed[0])}`);
      }
      return {
        id: currentUser.id,
        email: "current@bscan.test",
        displayName: "Current User",
        role: "PWD_USER" as const,
        status: "ACTIVE" as const,
      };
    });
}

async function seedPublicOrganization(id: string, options: { visible?: boolean } = {}) {
  await prisma.organization.create({
    data: {
      id,
      name: `Org ${id}`,
      slug: `slug-${id}`,
      description: "D",
      status: "PUBLISHED",
    },
  });
  if (options.visible !== false) {
    await prisma.verificationRecord.create({
      data: {
        id: `v-${id}`,
        organizationId: id,
        status: "VERIFIED",
        verifiedAt: new Date(),
        nextReviewAt: FAR_FUTURE,
      },
    });
  }
}

function auditCount(entityType = "SAVED_ITEM") {
  return prisma.auditLog.count({ where: { entityType } });
}

describe("saved items service", () => {
  beforeAll(async () => {
    const setup = await setupIsolatedDatabase();
    prisma = setup.prisma;
  });

  afterAll(async () => {
    await teardownIsolatedDatabase(prisma);
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    stubRequireRole();
    currentUser = { id: "pwd-A" };
    await prisma.auditLog.deleteMany({});
    await prisma.savedItem.deleteMany({});
    await prisma.userProfile.deleteMany({});
    await prisma.verificationRecord.deleteMany({});
    await prisma.service.deleteMany({});
    await prisma.opportunity.deleteMany({});
    await prisma.organization.deleteMany({});
    await seedPublicOrganization("org-1");
    await seedPublicOrganization("org-hidden", { visible: false });
    for (const id of ["pwd-A", "pwd-B"]) {
      await prisma.user.upsert({
        where: { id },
        update: {},
        create: { id, email: `${id}@bscan.test`, displayName: id, role: "PWD_USER", status: "ACTIVE" },
      });
    }
  });

  it("saves an organization once with a single audit event", async () => {
    await saveRecord({ itemType: "ORGANIZATION", targetId: "org-1" });
    expect(await auditCount()).toBe(1);
    expect(await prisma.savedItem.count()).toBe(1);
  });

  it("returns success on duplicate save WITHOUT another audit event", async () => {
    await saveRecord({ itemType: "ORGANIZATION", targetId: "org-1" });
    await saveRecord({ itemType: "ORGANIZATION", targetId: "org-1" });
    expect(await auditCount()).toBe(1);
    expect(await prisma.savedItem.count()).toBe(1);
  });

  it("handles concurrent duplicate saves safely", async () => {
    await Promise.allSettled([
      saveRecord({ itemType: "ORGANIZATION", targetId: "org-1" }),
      saveRecord({ itemType: "ORGANIZATION", targetId: "org-1" }),
    ]);
    expect(await prisma.savedItem.count()).toBe(1);
    expect(await auditCount()).toBeLessThanOrEqual(1);
  });

  it("removes an existing save with one DELETE audit event", async () => {
    await saveRecord({ itemType: "ORGANIZATION", targetId: "org-1" });
    await removeSavedRecord({ itemType: "ORGANIZATION", targetId: "org-1" });
    expect(await prisma.savedItem.count()).toBe(0);
    const events = await prisma.auditLog.findMany({ orderBy: { createdAt: "asc" } });
    expect(events.map((event) => event.action)).toEqual(["CREATE", "DELETE"]);
  });

  it("removing an absent save succeeds silently with no audit event", async () => {
    await removeSavedRecord({ itemType: "ORGANIZATION", targetId: "org-1" });
    expect(await auditCount()).toBe(0);
  });

  it("rejects saving targets that are not publicly visible", async () => {
    await expect(
      saveRecord({ itemType: "ORGANIZATION", targetId: "org-hidden" }),
    ).rejects.toThrow(SavedTargetUnavailableError);
    expect(await auditCount()).toBe(0);
  });

  it("denies non-PwD roles before touching data", async () => {
    vi.mocked(auth.requireRole).mockImplementationOnce(async () => {
      throw new Error("FORBIDDEN_ROLE:BSCAN_ADMIN");
    });
    await expect(saveRecord({ itemType: "ORGANIZATION", targetId: "org-1" })).rejects.toThrow(
      "FORBIDDEN_ROLE",
    );
    expect(await prisma.savedItem.count()).toBe(0);
  });

  it("isolates saves per user: one user cannot remove another's item", async () => {
    await saveRecord({ itemType: "ORGANIZATION", targetId: "org-1" });
    currentUser = { id: "pwd-B" };
    await removeSavedRecord({ itemType: "ORGANIZATION", targetId: "org-1" });
    expect(await prisma.savedItem.count({ where: { userId: "pwd-A" } })).toBe(1);
  });

  it("lists summaries without leaking titles of unavailable records", async () => {
    await saveRecord({ itemType: "ORGANIZATION", targetId: "org-1" });
    await saveRecord({ itemType: "ORGANIZATION", targetId: "org-hidden" }).catch(() => undefined);
    // Force-save an item whose target later became unavailable.
    await prisma.savedItem.create({
      data: { userId: "pwd-A", itemType: "ORGANIZATION", organizationId: "org-hidden" },
    });

    const summaries = await listSavedItemSummaries();
    const hidden = summaries.find((summary) => summary.targetId === "org-hidden");
    expect(hidden?.available).toBe(false);
    // The summary shape has no title/description/evidence fields at all.
    expect(Object.keys(hidden ?? {})).not.toContain("title");
    expect(JSON.stringify(summaries)).not.toContain("Org org-hidden");
  });

  it("audits only the safe target type and identifier (no owner duplication)", async () => {
    await saveRecord({ itemType: "ORGANIZATION", targetId: "org-1" });
    const event = await prisma.auditLog.findFirstOrThrow({ where: { entityType: "SAVED_ITEM" } });
    expect(event.summary).toBe("SAVED ORGANIZATION org-1");
    expect(event.actorId).toBe("pwd-A");
    expect(event.summary).not.toContain("pwd-A");
  });

  it("central boundary requires BOTH the PWD_USER role and saved:manage-own", async () => {
    // A consenting PWD_USER passes both checks and is returned.
    vi.mocked(auth.requireRole).mockResolvedValueOnce({
      id: currentUser.id,
      email: "current@bscan.test",
      displayName: "Current User",
      role: "PWD_USER" as const,
      status: "ACTIVE" as const,
    });
    const user = await requireSavedItemsAccess("/saved");
    expect(user.role).toBe("PWD_USER");

    // Simulated role/permission drift: a resolved user whose role lacks
    // saved:manage-own still receives the genuine 403 from the permission
    // check (no new roles are granted).
    vi.mocked(auth.requireRole).mockResolvedValueOnce({
      id: "drift-user",
      email: "drift@bscan.test",
      displayName: "Drift",
      role: "ORGANIZATION_REPRESENTATIVE" as const,
      status: "ACTIVE" as const,
    });
    await expect(requireSavedItemsAccess("/saved")).rejects.toThrow(
      "GENUINE_403_PERMISSION_DENIED",
    );

    // The canonical role gate itself remains in force for non-PwD roles.
    vi.mocked(auth.requireRole).mockImplementationOnce(async () => {
      throw new Error("REDIRECT_TO_SIGN_IN");
    });
    await expect(requireSavedItemsAccess("/saved")).rejects.toThrow(
      "REDIRECT_TO_SIGN_IN",
    );
  });
});
