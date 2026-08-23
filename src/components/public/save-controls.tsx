"use client";

import Link from "next/link";
import { useActionState } from "react";

import {
  idleSavedActionState,
  toggleSaveAction,
  type SavedActionState,
} from "@/lib/saved/actions";

const buttonBase =
  "inline-flex min-h-11 items-center justify-center rounded-xl border px-5 py-3 text-sm font-bold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/**
 * Save/remove control for public detail pages.
 *
 * - Guests: a sign-in link with a sanitized return path (no action fired).
 * - Authenticated non-PwD roles: nothing is rendered at all.
 * - PwD users: an idempotent save/remove form with polite status feedback.
 */
export function SaveControls({
  itemType,
  targetId,
  initiallySaved,
  isAuthenticated,
  isPwdUser,
  returnTo,
}: {
  itemType: "ORGANIZATION" | "SERVICE" | "OPPORTUNITY";
  targetId: string;
  initiallySaved: boolean;
  isAuthenticated: boolean;
  isPwdUser: boolean;
  returnTo: string;
}) {
  const [state, formAction, pending] = useActionState<SavedActionState, FormData>(
    toggleSaveAction,
    idleSavedActionState,
  );

  if (!isAuthenticated) {
    return (
      <Link
        href={`/sign-in?returnTo=${encodeURIComponent(returnTo)}`}
        className={`${buttonBase} border-border bg-surface text-primary-strong hover:border-primary hover:bg-primary-soft`}
      >
        Sign in to save this record
      </Link>
    );
  }

  if (!isPwdUser) {
    return null;
  }

  const saved = state.status === "success" ? !initiallySaved : initiallySaved;
  const savedNow = state.status === "idle" ? initiallySaved : saved;

  return (
    <div>
      <form action={formAction}>
        <input type="hidden" name="itemType" value={itemType} />
        <input type="hidden" name="targetId" value={targetId} />
        <input type="hidden" name="intent" value={savedNow ? "remove" : "save"} />
        <input type="hidden" name="returnTo" value={returnTo} />
        <button
          type="submit"
          disabled={pending}
          aria-live="polite"
          className={
            savedNow
              ? `${buttonBase} border-border bg-surface text-ink hover:border-error hover:text-error`
              : `${buttonBase} border-primary bg-primary text-white hover:bg-primary-strong`
          }
        >
          {pending
            ? "Working…"
            : savedNow
              ? "Remove from saved"
              : "Save for later"}
        </button>
      </form>
      <p role="status" className="mt-2 min-h-6 text-sm font-medium text-muted">
        {state.status !== "idle" && state.message ? state.message : ""}
      </p>
    </div>
  );
}
