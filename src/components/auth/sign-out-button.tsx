"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { authClient } from "@/lib/auth/auth-client";

export function SignOutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function signOut() {
    setPending(true);
    setMessage("");

    const result = await authClient.signOut();
    if (result.error) {
      setPending(false);
      setMessage("We could not sign you out. Please try again.");
      return;
    }

    router.push("/");
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={signOut}
        disabled={pending}
        className="inline-flex min-h-11 items-center rounded-lg border border-border bg-surface px-3 py-2 text-sm font-semibold text-primary-strong hover:border-primary hover:bg-primary-soft disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? "Signing out…" : "Sign out"}
      </button>
      <span className="sr-only" aria-live="polite">
        {message}
      </span>
    </>
  );
}
