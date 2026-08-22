import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { APIError } from "better-auth/api";

import { auth } from "@/lib/auth/auth";
import { loadActiveUserById } from "@/lib/auth/active-user";
import type { CurrentUser } from "@/lib/auth/active-user";

export type { CurrentUser } from "@/lib/auth/active-user";

export type SessionState =
  | { kind: "anonymous" }
  | { kind: "inactive" }
  | { kind: "active"; user: CurrentUser };

function containsCookie(requestHeaders: Headers, cookieName: string) {
  return (requestHeaders.get("cookie") ?? "")
    .split(";")
    .some((cookie) => cookie.trimStart().startsWith(`${cookieName}=`));
}

function isInactiveSessionError(error: unknown) {
  return (
    error instanceof APIError &&
    error.status === "UNAUTHORIZED" &&
    error.body?.code === "INVALID_EMAIL_OR_PASSWORD"
  );
}

async function loadSessionState(): Promise<SessionState> {
  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  const requestHeaders = await headers();
  const authContext = await auth.$context;
  const hasSessionCookie = containsCookie(
    requestHeaders,
    authContext.authCookies.sessionToken.name,
  );

  try {
    session = await auth.api.getSession({ headers: requestHeaders });
  } catch (error) {
    if (isInactiveSessionError(error)) {
      return { kind: "inactive" };
    }
    throw error;
  }

  if (!session?.user.id) {
    return hasSessionCookie ? { kind: "inactive" } : { kind: "anonymous" };
  }

  const user = await loadActiveUserById(session.user.id);
  return user ? { kind: "active", user } : { kind: "inactive" };
}

export const getSessionState = cache(loadSessionState);

export async function getCurrentUser() {
  const state = await getSessionState();
  return state.kind === "active" ? state.user : null;
}
