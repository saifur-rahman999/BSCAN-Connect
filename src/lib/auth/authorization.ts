import "server-only";

import { forbidden, redirect } from "next/navigation";

import type { CurrentUser } from "@/lib/auth/active-user";
import { getCurrentUser } from "@/lib/auth/current-user";
import type { AppRole, Permission } from "@/lib/auth/permissions";
import { hasPermission } from "@/lib/auth/permissions";
import { sanitizeReturnTo } from "@/lib/auth/safe-return";

function redirectToSignIn(returnTo: string): never {
  const safeReturnTo = sanitizeReturnTo(returnTo);
  redirect(`/sign-in?returnTo=${encodeURIComponent(safeReturnTo)}`);
}

export async function requireUser(returnTo = "/profile") {
  const user = await getCurrentUser();
  if (!user) {
    redirectToSignIn(returnTo);
  }

  return user;
}

export async function requireRole(
  roles: Exclude<AppRole, "GUEST"> | readonly Exclude<AppRole, "GUEST">[],
  returnTo = "/profile",
) {
  const user = await requireUser(returnTo);
  const allowedRoles = Array.isArray(roles) ? roles : [roles];

  if (!allowedRoles.includes(user.role)) {
    forbidden();
  }

  return user;
}

export async function requirePermission(
  permission: Permission,
  returnTo = "/profile",
) {
  const user = await requireUser(returnTo);

  if (!hasPermission(user.role, permission)) {
    forbidden();
  }

  return user;
}

export function canAccessAdmin(user: CurrentUser | null) {
  return user ? hasPermission(user.role, "user:manage") : false;
}
