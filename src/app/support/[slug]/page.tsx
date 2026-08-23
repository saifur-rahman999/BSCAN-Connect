import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { MatchPanel } from "@/components/public/match-panel";
import { EvidenceSection } from "@/components/public/evidence-section";
import { SaveControls } from "@/components/public/save-controls";
import { enMessages } from "@/i18n/messages/en";
import { getCurrentUser } from "@/lib/auth/current-user";
import { buildServiceMatchPanel } from "@/lib/matching/match-service";
import {
  getPublicServiceByKey,
  listVisibleOrganizationRefs,
} from "@/lib/public/public-repository";
import { isRecordSavedForUser } from "@/lib/saved/saved-service";

const messages = enMessages.publicDiscovery;

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const record = await getPublicServiceByKey({ slug });
  return { title: record ? record.title : "Service" };
}

export default async function ServiceDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const record = await getPublicServiceByKey({ slug });
  if (!record) {
    notFound();
  }

  const sessionUser = await getCurrentUser();
  const isPwdUser = sessionUser?.role === "PWD_USER";
  const [matchPanel, refs, savedInitially] = await Promise.all([
    buildServiceMatchPanel(record.id, sessionUser ?? null),
    listVisibleOrganizationRefs(record.organizationId),
    isPwdUser && sessionUser
      ? isRecordSavedForUser(sessionUser.id, "SERVICE", record.id)
      : Promise.resolve(false),
  ]);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary">
        Service · {record.category}
      </p>
      <h1 className="mt-2 text-4xl font-bold tracking-tight text-ink">{record.title}</h1>
      <p className="mt-3 text-lg text-muted">
        Provided by{" "}
        <Link
          href={`/organizations/${record.organizationSlug}`}
          className="font-semibold text-primary-strong underline decoration-2 underline-offset-2 hover:text-primary"
        >
          {record.organizationName}
        </Link>
      </p>

      <ul className="mt-4 flex flex-wrap gap-2 text-xs font-bold uppercase tracking-[0.08em]">
        <li className="inline-flex min-h-7 items-center rounded-full border border-border bg-surface px-3 py-1">
          {messages.deliveryModeLabels[record.deliveryMode]}
        </li>
        {record.district ? (
          <li className="inline-flex min-h-7 items-center rounded-full border border-border bg-surface px-3 py-1">
            {record.district}
          </li>
        ) : null}
      </ul>

      <div className="mt-8">
        <SaveControls
          itemType="SERVICE"
          targetId={record.id}
          initiallySaved={savedInitially}
          isAuthenticated={!!sessionUser}
          isPwdUser={isPwdUser}
          returnTo={`/support/${record.slug}`}
        />
      </div>

      <MatchPanel panel={matchPanel} />

      <section aria-labelledby="service-about" className="mt-10">
        <h2 id="service-about" className="text-xl font-bold text-ink">
          About this service
        </h2>
        <p className="mt-2 font-semibold text-ink">{record.summary}</p>
        <p className="mt-3 whitespace-pre-line text-muted">{record.description}</p>
      </section>

      {record.accessibilitySummary ? (
        <section aria-labelledby="service-accessibility" className="mt-8">
          <h2 id="service-accessibility" className="text-xl font-bold text-ink">
            {messages.accessibilitySummaryHeading}
          </h2>
          <p className="mt-2 whitespace-pre-line text-muted">{record.accessibilitySummary}</p>
        </section>
      ) : null}

      {record.eligibilitySummary ? (
        <section aria-labelledby="service-eligibility" className="mt-8">
          <h2 id="service-eligibility" className="text-xl font-bold text-ink">
            {messages.eligibilityHeading}
          </h2>
          <p className="mt-2 whitespace-pre-line text-muted">{record.eligibilitySummary}</p>
          <p className="mt-2 text-sm text-muted">
            Eligibility is decided by the organization; B-SCAN Connect does not guarantee any
            outcome.
          </p>
        </section>
      ) : null}

      {record.contactInstructions ? (
        <section aria-labelledby="service-contact-instructions" className="mt-8">
          <h2 id="service-contact-instructions" className="text-xl font-bold text-ink">
            {messages.contactInstructionsHeading}
          </h2>
          <p className="mt-2 whitespace-pre-line text-muted">{record.contactInstructions}</p>
        </section>
      ) : null}

      <EvidenceSection sources={record.sources} verification={record.verification} />

      {refs.services.filter((service) => service.id !== record.id).length > 0 ||
      refs.opportunities.length > 0 ? (
        <section aria-labelledby="org-more" className="mt-8 rounded-2xl border border-border bg-surface p-6">
          <h2 id="org-more" className="text-xl font-bold text-ink">
            More from {record.organizationName}
          </h2>
          <h3 className="mt-4 text-sm font-bold uppercase tracking-[0.1em] text-primary-strong">
            {messages.opportunitiesFromOrganization}
          </h3>
          {refs.opportunities.length === 0 ? (
            <p className="mt-1 text-sm text-muted">No published opportunities right now.</p>
          ) : (
            <ul className="mt-2 space-y-1">
              {refs.opportunities.map((opportunity) => (
                <li key={opportunity.id}>
                  <Link
                    href={`/opportunities/${opportunity.slug}`}
                    className="font-semibold text-primary-strong underline decoration-2 underline-offset-2 hover:text-primary"
                  >
                    {opportunity.title}
                  </Link>{" "}
                  <span className="text-sm text-muted">({opportunity.kindLabel})</span>
                </li>
              ))}
            </ul>
          )}
          <h3 className="mt-5 text-sm font-bold uppercase tracking-[0.1em] text-primary-strong">
            {messages.servicesFromOrganization}
          </h3>
          <ul className="mt-2 space-y-1">
            {refs.services
              .filter((service) => service.id !== record.id)
              .map((service) => (
                <li key={service.id}>
                  <Link
                    href={`/support/${service.slug}`}
                    className="font-semibold text-primary-strong underline decoration-2 underline-offset-2 hover:text-primary"
                  >
                    {service.title}
                  </Link>{" "}
                  <span className="text-sm text-muted">({service.kindLabel})</span>
                </li>
              ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
