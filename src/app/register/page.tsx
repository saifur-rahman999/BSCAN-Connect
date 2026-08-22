import type { Metadata } from "next";

import { RegistrationForm } from "@/components/auth/registration-form";

export const metadata: Metadata = { title: "Register" };

export default function RegisterPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary">
        Create a PwD user account
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-ink sm:text-5xl">
        Register
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-muted">
        Registration creates only a standard PwD user account. It does not collect disability, diagnosis, support, or accessibility details.
      </p>
      <div className="mt-10 rounded-2xl border border-border bg-surface p-6 shadow-card sm:p-8">
        <RegistrationForm />
      </div>
    </div>
  );
}
