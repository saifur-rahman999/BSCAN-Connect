import type { Metadata } from "next";

import { SignInForm } from "@/components/auth/sign-in-form";
import { sanitizeReturnTo } from "@/lib/auth/safe-return";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  const requestedReturnTo = (await searchParams).returnTo;
  const returnTo = sanitizeReturnTo(
    typeof requestedReturnTo === "string" ? requestedReturnTo : undefined,
  );

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary">
        Secure account access
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-ink sm:text-5xl">
        Sign in
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-muted">
        Enter the email address and password for your local B-SCAN Connect account.
      </p>
      <div className="mt-10 rounded-2xl border border-border bg-surface p-6 shadow-card sm:p-8">
        <SignInForm returnTo={returnTo} />
      </div>
    </div>
  );
}
