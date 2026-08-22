import { beforeEach, describe, expect, it, vi } from "vitest";

import { requirePermission, requireRole, requireUser } from "@/lib/auth/authorization";
import type { AppRole } from "@/lib/auth/permissions";

const authState = vi.hoisted(() => ({
  user: null as null | {
    id: string;
    email: string;
    displayName: string;
    role: Exclude<AppRole, "GUEST">;
    status: "ACTIVE";
  },
}));
const navigation = vi.hoisted(() => ({
  redirect: vi.fn((destination: string) => {
    throw new Error(`REDIRECT:${destination}`);
  }),
  forbidden: vi.fn(() => {
    throw new Error("FORBIDDEN");
  }),
}));

vi.mock("@/lib/auth/current-user", () => ({
  getCurrentUser: () => Promise.resolve(authState.user),
}));

vi.mock("next/navigation", () => navigation);

function activeUser(role: Exclude<AppRole, "GUEST">) {
  return {
    id: `fictional-${role.toLowerCase()}`,
    email: `${role.toLowerCase()}@example.invalid`,
    displayName: "Fictional User",
    role,
    status: "ACTIVE" as const,
  };
}

describe("server authorization helpers", () => {
  beforeEach(() => {
    authState.user = null;
    navigation.redirect.mockClear();
    navigation.forbidden.mockClear();
  });

  it("redirects guests to sign-in with a sanitized return destination", async () => {
    await expect(requireUser("/admin")).rejects.toThrow(
      "REDIRECT:/sign-in?returnTo=%2Fadmin",
    );
    await expect(requireUser("https://attacker.example/")).rejects.toThrow(
      "REDIRECT:/sign-in?returnTo=%2Fprofile",
    );
  });

  it.each([
    "PWD_USER",
    "REFERRAL_OFFICER",
    "ORGANIZATION_REPRESENTATIVE",
  ] as const)("denies %s access to administration", async (role) => {
    authState.user = activeUser(role);
    await expect(requirePermission("user:manage", "/admin")).rejects.toThrow(
      "FORBIDDEN",
    );
  });

  it("allows a B-SCAN administrator to enter administration", async () => {
    authState.user = activeUser("BSCAN_ADMIN");
    await expect(requirePermission("user:manage", "/admin")).resolves.toEqual(
      authState.user,
    );
  });

  it("enforces role checks independently of interface visibility", async () => {
    authState.user = activeUser("PWD_USER");
    await expect(requireRole("BSCAN_ADMIN", "/admin")).rejects.toThrow(
      "FORBIDDEN",
    );
  });
});
