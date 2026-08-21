import { describe, expect, it } from "vitest";

import {
  appRoles,
  hasPermission,
  permissions,
  type AppRole,
  type Permission,
} from "@/lib/auth/permissions";

const expectedPermissionGrants: Record<AppRole, readonly Permission[]> = {
  GUEST: ["public:read"],
  PWD_USER: [
    "public:read",
    "profile:manage-own",
    "saved:manage-own",
    "application:manage-own",
    "referral:create-own",
    "referral:read-own",
  ],
  BSCAN_ADMIN: [
    "public:read",
    "profile:manage-own",
    "saved:manage-own",
    "application:manage-own",
    "referral:create-own",
    "referral:read-own",
    "referral:manage-assigned",
    "content:create",
    "content:review",
    "content:publish",
    "content:manage-own-organization",
    "user:manage",
    "audit:read",
    "analytics:read",
  ],
  REFERRAL_OFFICER: [
    "public:read",
    "referral:manage-assigned",
    "content:create",
    "content:review",
  ],
  ORGANIZATION_REPRESENTATIVE: [
    "public:read",
    "content:manage-own-organization",
  ],
};

describe("role permissions", () => {
  it("matches the complete explicit grant and denial matrix", () => {
    expect(Object.keys(expectedPermissionGrants).sort()).toEqual([...appRoles].sort());

    for (const role of appRoles) {
      for (const permission of permissions) {
        const expected = expectedPermissionGrants[role].includes(permission);
        expect(hasPermission(role, permission)).toBe(expected);
      }
    }
  });

  it("keeps publication, user, audit, and analytics permissions administrator-only", () => {
    const administratorOnlyPermissions = [
      "content:publish",
      "user:manage",
      "audit:read",
      "analytics:read",
    ] as const satisfies readonly Permission[];

    for (const permission of administratorOnlyPermissions) {
      expect(hasPermission("BSCAN_ADMIN", permission)).toBe(true);

      for (const role of appRoles.filter((role) => role !== "BSCAN_ADMIN")) {
        expect(hasPermission(role, permission)).toBe(false);
      }
    }
  });

  it("models organization-representative ownership scope without claiming ownership enforcement", () => {
    expect(
      hasPermission("ORGANIZATION_REPRESENTATIVE", "content:manage-own-organization"),
    ).toBe(true);
    expect(hasPermission("ORGANIZATION_REPRESENTATIVE", "content:create")).toBe(false);
    expect(hasPermission("ORGANIZATION_REPRESENTATIVE", "content:review")).toBe(false);
    expect(hasPermission("ORGANIZATION_REPRESENTATIVE", "content:publish")).toBe(false);
  });
});
