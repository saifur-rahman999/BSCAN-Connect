import type { UserRole } from "@/generated/prisma/client";

export const appRoles = [
  "GUEST",
  "PWD_USER",
  "BSCAN_ADMIN",
  "REFERRAL_OFFICER",
  "ORGANIZATION_REPRESENTATIVE",
] as const;

export type AppRole = UserRole | "GUEST";

export const permissions = [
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
] as const;

export type Permission = (typeof permissions)[number];

const rolePermissions: Record<AppRole, ReadonlySet<Permission>> = {
  GUEST: new Set(["public:read"]),
  PWD_USER: new Set([
    "public:read",
    "profile:manage-own",
    "saved:manage-own",
    "application:manage-own",
    "referral:create-own",
    "referral:read-own",
  ]),
  REFERRAL_OFFICER: new Set([
    "public:read",
    "referral:manage-assigned",
    "content:create",
    "content:review",
  ]),
  BSCAN_ADMIN: new Set(permissions),
  ORGANIZATION_REPRESENTATIVE: new Set([
    "public:read",
    "content:manage-own-organization",
  ]),
};

export function hasPermission(role: AppRole, permission: Permission) {
  return rolePermissions[role].has(permission);
}
