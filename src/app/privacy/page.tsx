import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy notice" };

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary">
        Prototype notice — phase-1a-v1
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-ink sm:text-5xl">
        Privacy notice
      </h1>
      <div className="mt-8 space-y-6 rounded-2xl border border-border bg-surface p-6 text-muted shadow-card sm:p-8">
        <section aria-labelledby="privacy-collected">
          <h2 id="privacy-collected" className="text-2xl font-bold text-ink">
            What registration collects
          </h2>
          <p className="mt-3">
            Registration collects only your display name, email address, a securely hashed password, and the time and version of this acknowledgment.
          </p>
        </section>
        <section aria-labelledby="privacy-not-collected">
          <h2 id="privacy-not-collected" className="text-2xl font-bold text-ink">
            What registration does not collect
          </h2>
          <p className="mt-3">
            It does not ask for disability, diagnosis, support needs, accessibility preferences, referrals, or application information.
          </p>
        </section>
        <section aria-labelledby="privacy-prototype">
          <h2 id="privacy-prototype" className="text-2xl font-bold text-ink">
            Academic prototype limitation
          </h2>
          <p className="mt-3">
            This local semester prototype is not a production service or a legal-compliance claim. Use fictional test accounts only and do not enter real sensitive personal information.
          </p>
        </section>
      </div>
    </div>
  );
}
