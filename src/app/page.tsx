import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { enMessages } from "@/i18n/messages/en";

const valueCards = [
  {
    title: "Find relevant support",
    description:
      "Discover verified organizations, services, education, training, scholarships, and employment opportunities in one place.",
  },
  {
    title: "Understand every match",
    description:
      "See plain-language reasons for each potential match and clear notices when eligibility information still needs confirmation.",
  },
  {
    title: "Track next steps",
    description:
      "Keep referrals, applications, saved items, and status updates organized without losing the history of what happened.",
  },
  {
    title: "Keep personal details private",
    description:
      "Your disability, support needs, and accessibility preferences are private and are never shown as public directory information.",
  },
];

const plannedSteps = [
  "Tell B-SCAN Connect what kind of support or opportunity you are looking for.",
  "Review potential matches with understandable reasons and missing-information warnings.",
  "Save useful records, request a referral, or track an application in one private workspace.",
];

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
      <section className="overflow-hidden rounded-[2rem] border border-border bg-surface shadow-card">
        <div className="grid gap-10 px-6 py-10 sm:px-10 sm:py-14 lg:grid-cols-[1.35fr_0.65fr] lg:items-center lg:px-14 lg:py-20">
          <div>
            <p className="mb-4 text-sm font-bold uppercase tracking-[0.16em] text-primary">
              {enMessages.home.eyebrow}
            </p>
            <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-[-0.035em] text-ink sm:text-5xl lg:text-6xl">
              {enMessages.home.heading}
            </h1>
            <p className="mt-6 max-w-2xl text-lg text-muted sm:text-xl">
              {enMessages.home.introduction}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/support">Explore planned support</ButtonLink>
              <ButtonLink href="/opportunities" variant="secondary">
                View opportunities
              </ButtonLink>
            </div>
            <p className="mt-6 max-w-2xl border-l-4 border-primary bg-primary-soft px-4 py-3 text-sm text-ink">
              B-SCAN Connect will show potential matches, not guarantees. External organizations make final service, admission, and employment decisions.
            </p>
          </div>

          <aside
            aria-labelledby="trust-title"
            className="rounded-3xl border border-border bg-page p-6 sm:p-8"
          >
            <StatusBadge tone="planned">Phase 0 foundation</StatusBadge>
            <h2 id="trust-title" className="mt-5 text-2xl font-bold text-ink">
              Trustworthy information, handled with care
            </h2>
            <ul className="mt-5 space-y-4 text-muted">
              <li className="border-b border-border pb-4">
                Published records will retain their source and verification history.
              </li>
              <li className="border-b border-border pb-4">
                Missing information will be shown, never assumed to confirm eligibility.
              </li>
              <li>
                Sensitive profile details will stay private and access-controlled.
              </li>
            </ul>
          </aside>
        </div>
      </section>

      <section aria-labelledby="benefits-title" className="py-16 sm:py-20">
        <div className="max-w-3xl">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary">
            One clearer path
          </p>
          <h2 id="benefits-title" className="mt-3 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Support navigation designed around people
          </h2>
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          {valueCards.map((card, index) => (
            <Card key={card.title} eyebrow={`0${index + 1}`} title={card.title}>
              <p>{card.description}</p>
            </Card>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="journey-title"
        className="rounded-[2rem] bg-ink px-6 py-10 text-white sm:px-10 sm:py-14"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary-soft">
              Planned journey
            </p>
            <h2 id="journey-title" className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              From a need to a practical next step
            </h2>
          </div>
          <StatusBadge tone="neutral">English first, Bangla-ready</StatusBadge>
        </div>
        <ol className="mt-9 grid gap-5 md:grid-cols-3">
          {plannedSteps.map((step, index) => (
            <li key={step} className="rounded-2xl border border-white/20 bg-white/5 p-6">
              <span aria-hidden="true" className="text-sm font-bold text-primary-soft">
                STEP {index + 1}
              </span>
              <p className="mt-3 text-base text-white/90">{step}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
