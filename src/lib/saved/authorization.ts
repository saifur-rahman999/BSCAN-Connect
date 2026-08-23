import "server-only";

import { forbidden } from "next/navigation";

import { requireRole } from "@/lib/auth/authorization";
import type { CurrentUser } from "@/lib/auth/active-user";
import { hasPermission } from "@/lib/auth/permissions";

/**
 * Single centralized boundary for every Saved Items access (save, unsave,
 * list, and the /saved page). Requires BOTH:
 *
 * 1. the exact active role `PWD_USER` (canonical server authorization,
 *    including the sanitized guest sign-in redirect); and
 * 2. the established `saved:manage-own` permission (defense in depth: if
 *    role-permission mappings ever drift, the boundary still produces the
 *    genuine HTTP 403).
 *
 * No new role receives the permission. The check runs before any target
 * lookup, SavedItem lookup, or mutation.
 */
export async function requireSavedItemsAccess(
  returnTo = "/saved",
): Promise<CurrentUser> {
  const user = await requireRole("PWD_USER", returnTo);
  if (!hasPermission(user.role, "saved:manage-own")) {
    forbidden();
  }
  return user;
}
