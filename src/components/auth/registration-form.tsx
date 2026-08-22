"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { GENERIC_REGISTRATION_MESSAGE } from "@/lib/auth/constants";
import { registrationRequestSchema } from "@/lib/auth/validation";

type RegistrationField =
  | "name"
  | "email"
  | "password"
  | "passwordConfirmation"
  | "privacyNoticeAcknowledged";
type FieldErrors = Partial<Record<RegistrationField, string[]>>;

const fieldStyles =
  "mt-2 min-h-12 w-full rounded-xl border border-border bg-surface px-4 py-3 text-base text-ink focus:border-primary disabled:cursor-wait disabled:bg-page";

function FieldError({ id, messages }: { id: string; messages?: string[] }) {
  if (!messages?.length) {
    return null;
  }

  return (
    <div id={id} className="mt-2 text-sm font-semibold text-danger">
      {messages.map((message) => (
        <p key={message}>{message}</p>
      ))}
    </div>
  );
}

export function RegistrationForm() {
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submissionError, setSubmissionError] = useState("");
  const [completionMessage, setCompletionMessage] = useState("");
  const [pending, setPending] = useState(false);
  const errorSummaryRef = useRef<HTMLDivElement>(null);

  const hasErrors = submissionError || Object.keys(fieldErrors).length > 0;

  useEffect(() => {
    if (hasErrors) {
      errorSummaryRef.current?.focus();
    }
  }, [hasErrors, fieldErrors, submissionError]);

  async function submitRegistration(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setSubmissionError("");
    setCompletionMessage("");

    const form = event.currentTarget;
    const formData = new FormData(form);
    const parsed = registrationRequestSchema.safeParse({
      name: formData.get("name"),
      email: formData.get("email"),
      password: formData.get("password"),
      passwordConfirmation: formData.get("passwordConfirmation"),
      privacyNoticeAcknowledged:
        formData.get("privacyNoticeAcknowledged") === "on",
    });

    if (!parsed.success) {
      setFieldErrors(parsed.error.flatten().fieldErrors as FieldErrors);
      return;
    }

    setPending(true);

    try {
      const response = await fetch("/api/auth/sign-up/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      if (!response.ok) {
        setSubmissionError(
          "We could not complete registration. Check the form and try again.",
        );
        return;
      }

      form.reset();
      setCompletionMessage(GENERIC_REGISTRATION_MESSAGE);
    } catch {
      setSubmissionError(
        "Registration is temporarily unavailable. Please try again.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <form noValidate onSubmit={submitRegistration} className="space-y-6">
      {hasErrors ? (
        <div
          ref={errorSummaryRef}
          tabIndex={-1}
          role="alert"
          aria-labelledby="registration-error-title"
          className="rounded-xl border-2 border-danger bg-surface p-4"
        >
          <h2 id="registration-error-title" className="font-bold text-danger">
            Check your registration details
          </h2>
          <p className="mt-1 text-sm text-ink">
            {submissionError || "Correct the fields marked below, then submit again."}
          </p>
        </div>
      ) : null}

      <div>
        <label htmlFor="registration-name" className="font-bold text-ink">
          Display name
        </label>
        <p id="registration-name-help" className="mt-1 text-sm text-muted">
          Enter the name you want B-SCAN Connect to show in your account.
        </p>
        <input
          id="registration-name"
          name="name"
          type="text"
          autoComplete="name"
          disabled={pending}
          aria-invalid={fieldErrors.name ? true : undefined}
          aria-describedby={`registration-name-help${fieldErrors.name ? " registration-name-error" : ""}`}
          className={fieldStyles}
        />
        <FieldError id="registration-name-error" messages={fieldErrors.name} />
      </div>

      <div>
        <label htmlFor="registration-email" className="font-bold text-ink">
          Email address
        </label>
        <p id="registration-email-help" className="mt-1 text-sm text-muted">
          We store email addresses in lowercase for consistent sign-in.
        </p>
        <input
          id="registration-email"
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          spellCheck={false}
          disabled={pending}
          aria-invalid={fieldErrors.email ? true : undefined}
          aria-describedby={`registration-email-help${fieldErrors.email ? " registration-email-error" : ""}`}
          className={fieldStyles}
        />
        <FieldError id="registration-email-error" messages={fieldErrors.email} />
      </div>

      <div>
        <label htmlFor="registration-password" className="font-bold text-ink">
          Password
        </label>
        <p id="registration-password-help" className="mt-1 text-sm text-muted">
          Use 12–128 characters. A longer, unique passphrase is easier to remember and harder to guess. Spaces are preserved.
        </p>
        <input
          id="registration-password"
          name="password"
          type="password"
          autoComplete="new-password"
          disabled={pending}
          aria-invalid={fieldErrors.password ? true : undefined}
          aria-describedby={`registration-password-help${fieldErrors.password ? " registration-password-error" : ""}`}
          className={fieldStyles}
        />
        <FieldError id="registration-password-error" messages={fieldErrors.password} />
      </div>

      <div>
        <label
          htmlFor="registration-password-confirmation"
          className="font-bold text-ink"
        >
          Confirm password
        </label>
        <input
          id="registration-password-confirmation"
          name="passwordConfirmation"
          type="password"
          autoComplete="new-password"
          disabled={pending}
          aria-invalid={fieldErrors.passwordConfirmation ? true : undefined}
          aria-describedby={
            fieldErrors.passwordConfirmation
              ? "registration-password-confirmation-error"
              : undefined
          }
          className={fieldStyles}
        />
        <FieldError
          id="registration-password-confirmation-error"
          messages={fieldErrors.passwordConfirmation}
        />
      </div>

      <div>
        <div className="flex items-start gap-3 rounded-xl border border-border bg-page p-4">
          <input
            id="privacy-notice-acknowledgment"
            name="privacyNoticeAcknowledged"
            type="checkbox"
            disabled={pending}
            aria-invalid={fieldErrors.privacyNoticeAcknowledged ? true : undefined}
            aria-describedby={
              fieldErrors.privacyNoticeAcknowledged
                ? "privacy-notice-acknowledgment-error"
                : undefined
            }
            className="mt-1 size-6 shrink-0 accent-primary"
          />
          <label htmlFor="privacy-notice-acknowledgment" className="text-ink">
            I have read and acknowledge the required prototype{" "}
            <Link href="/privacy" className="font-bold text-primary-strong underline">
              privacy notice
            </Link>
            .
          </label>
        </div>
        <FieldError
          id="privacy-notice-acknowledgment-error"
          messages={fieldErrors.privacyNoticeAcknowledged}
        />
      </div>

      <Button type="submit" disabled={pending} className="w-full sm:w-auto">
        {pending ? "Creating account…" : "Create account"}
      </Button>

      <div aria-live="polite" aria-atomic="true">
        {completionMessage ? (
          <p className="rounded-xl border border-primary bg-primary-soft p-4 font-semibold text-ink">
            {completionMessage}{" "}
            <Link href="/sign-in" className="text-primary-strong underline">
              Continue to sign in
            </Link>
            .
          </p>
        ) : null}
      </div>
    </form>
  );
}
