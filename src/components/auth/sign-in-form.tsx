"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { GENERIC_INVALID_CREDENTIALS_MESSAGE } from "@/lib/auth/constants";
import { signInRequestSchema } from "@/lib/auth/validation";

type SignInField = "email" | "password";
type FieldErrors = Partial<Record<SignInField, string[]>>;

const fieldStyles =
  "mt-2 min-h-12 w-full rounded-xl border border-border bg-surface px-4 py-3 text-base text-ink focus:border-primary disabled:cursor-wait disabled:bg-page";

export function SignInForm({ returnTo }: { returnTo: string }) {
  const router = useRouter();
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submissionError, setSubmissionError] = useState("");
  const [pending, setPending] = useState(false);
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  const hasErrors = submissionError || Object.keys(fieldErrors).length > 0;

  useEffect(() => {
    if (hasErrors) {
      errorSummaryRef.current?.focus();
    }
  }, [hasErrors, fieldErrors, submissionError]);

  async function submitSignIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setSubmissionError("");

    const formData = new FormData(event.currentTarget);
    const parsed = signInRequestSchema.safeParse({
      email: formData.get("email"),
      password: formData.get("password"),
    });

    if (!parsed.success) {
      const errors = parsed.error.flatten().fieldErrors as FieldErrors;
      setFieldErrors({
        email: errors.email ?? ["Enter a valid email address."],
        password: errors.password,
      });
      return;
    }

    setPending(true);

    try {
      const response = await fetch("/api/auth/sign-in/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      if (!response.ok) {
        setSubmissionError(GENERIC_INVALID_CREDENTIALS_MESSAGE);
        return;
      }

      router.push(returnTo);
      router.refresh();
    } catch {
      setSubmissionError("Sign-in is temporarily unavailable. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form noValidate onSubmit={submitSignIn} className="space-y-6">
      {hasErrors ? (
        <div
          ref={errorSummaryRef}
          tabIndex={-1}
          role="alert"
          aria-labelledby="sign-in-error-title"
          className="rounded-xl border-2 border-danger bg-surface p-4"
        >
          <h2 id="sign-in-error-title" className="font-bold text-danger">
            We could not sign you in
          </h2>
          <p className="mt-1 text-sm text-ink">
            {submissionError || "Correct the fields marked below, then submit again."}
          </p>
        </div>
      ) : null}

      <div>
        <label htmlFor="sign-in-email" className="font-bold text-ink">
          Email address
        </label>
        <input
          id="sign-in-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          spellCheck={false}
          disabled={pending}
          aria-invalid={fieldErrors.email ? true : undefined}
          aria-describedby={fieldErrors.email ? "sign-in-email-error" : undefined}
          className={fieldStyles}
        />
        {fieldErrors.email ? (
          <p id="sign-in-email-error" className="mt-2 text-sm font-semibold text-danger">
            {fieldErrors.email[0]}
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="sign-in-password" className="font-bold text-ink">
          Password
        </label>
        <input
          id="sign-in-password"
          name="password"
          type="password"
          autoComplete="current-password"
          disabled={pending}
          aria-invalid={fieldErrors.password ? true : undefined}
          aria-describedby={fieldErrors.password ? "sign-in-password-error" : undefined}
          className={fieldStyles}
        />
        {fieldErrors.password ? (
          <p id="sign-in-password-error" className="mt-2 text-sm font-semibold text-danger">
            Enter your password.
          </p>
        ) : null}
      </div>

      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? "Signing in…" : "Sign in"}
      </Button>

      <p className="text-sm text-muted">
        Need an account?{" "}
        <Link href="/register" className="font-bold text-primary-strong underline">
          Register
        </Link>
        . Password reset and email verification are not available in Phase 1A.
      </p>
    </form>
  );
}
