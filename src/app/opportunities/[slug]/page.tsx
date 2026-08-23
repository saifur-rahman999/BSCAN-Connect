import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { MatchPanel } from "@/components/public/match-panel";
import { EvidenceSection } from "@/components/public/evidence-section";
import { SaveControls } from "@/components/public/save-controls";
import { enMessages } from "@/i18n/messages/en";
import { getCurrentUser } from "@/lib/auth/current-user";
import { buildOpportunityMatchPanel } from "@/lib/matching/match-service";
import {
  getPublicOpportunityByKey,
  listVisibleOrganizationRefs,
} from "@/lib/public/public-repository";
import { isRecordSavedForUser } from "@/lib/saved/saved-service";

const messages = enMessages.publicDiscovery;

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const record = await getPublicOpportunityByKey({ slug });
  return { title: record ? record.title : "Opportunity" };
}

export default async function OpportunityDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const record = await getPublicOpportunityByKey({ slug });
  if (!record) {
    notFound();
  }

  const sessionUser = await getCurrentUser();
  const isPwdUser = sessionUser?.role === "PWD_USER";
  const [matchPanel, refs, savedInitially] = await Promise.all([
    buildOpportunityMatchPanel(record.id, sessionUser ?? null),
    listVisibleOrganizationRefs(record.organizationId),
    isPwdUser && sessionUser
      ? isRecordSavedForUser(sessionUser.id, "OPPORTUNITY", record.id)
      : Promise.resolve(false),
  ]);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary">
        {messages.opportunityTypeLabels[record.type]}
      </p>
      <h1 className="mt-2 text-4xl font-bold tracking-tight text-ink">{record.title}</h1>
      <p className="mt-3 text-lg text-muted">
        Offered by{" "}
        <Link
          href={`/organizations/${record.organizationSlug}`}
          className="font-semibold text-primary-strong underline decoration-2 underline-offset-2 hover:text-primary"
        >
          {record.organizationName}
        </Link>
      </p>

      <ul className="mt-4 flex flex-wrap gap-2 text-xs font-bold uppercase tracking-[0.08em]">
        <li className="inline-flex min-h-7 items-center rounded-full border border-border bg-surface px-3 py-1">
          {messages.classificationLabels[record.inclusionClassification]}
        </li>
        <li className="inline-flex min-h-7 items-center rounded-full border border-border bg-surface px-3 py-1">
          {messages.deliveryModeLabels[record.deliveryMode]}
        </li>
        {record.deadlineDate ? (
          <li
            className={`inline-flex min-h-7 items-center rounded-full border bg-surface px-3 py-1 ${
              record.isClosed
                ? "border-error/40 text-error"
                : "border-border text-muted"
            }`}
          >
            {record.isClosed
              ? messages.closedApplications
              : `${messages.deadlineLabel}: ${record.deadlineDate}`}
          </li>
        ) : null}
      </ul>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <SaveControls
          itemType="OPPORTUNITY"
          targetId={record.id}
          initiallySaved={savedInitially}
          isAuthenticated={!!sessionUser}
          isPwdUser={isPwdUser}
          returnTo={`/opportunities/${record.slug}`}
        />
        {!record.isClosed && record.applicationUrl ? (
          <a
            href={record.applicationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center rounded-xl border border-primary bg-primary px-5 py-3 text-sm font-bold text-white hover:bg-primary-strong"
          >
            Apply at the organization website
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        ) : null}
      </div>

      <MatchPanel panel={matchPanel} />

      <section aria-labelledby="opportunity-about" className="mt-10">
        <h2 id="opportunity-about" className="text-xl font-bold text-ink">
          About this opportunity
        </h2>
        <p className="mt-2 font-semibold text-ink">{record.summary}</p>
        <p className="mt-3 whitespace-pre-line text-muted">{record.description}</p>
      </section>

      <dl className="mt-8 grid gap-4 sm:grid-cols-2">
        {record.activeFromDate ? (
          <div className="rounded-xl border border-border bg-surface p-4">
            <dt className="text-sm font-bold uppercase tracking-[0.08em] text-primary-strong">
              Active from
            </dt>
            <dd className="mt-1 text-muted">{record.activeFromDate} (Bangladesh local time)</dd>
          </div>
        ) : null}
        {record.deadlineDate ? (
          <div className="rounded-xl border border-border bg-surface p-4">
            <dt className="text-sm font-bold uppercase tracking-[0.08em] text-primary-strong">
              {messages.deadlineLabel}
            </dt>
            <dd className="mt-1 text-muted">
              {record.deadlineDate} (Bangladesh local time; the deadline day stays open)
            </dd>
          </div>
        ) : null}
        {record.educationRequirement ? (
          <div className="rounded-xl border border-border bg-surface p-4">
            <dt className="text-sm font-bold uppercase tracking-[0.08em] text-primary-strong">
              Education requirement
            </dt>
            <dd className="mt-1 text-muted">{record.educationRequirement}</dd>
          </div>
        ) : null}
        {record.minimumAge !== null || record.maximumAge !== null ? (
          <div className="rounded-xl border border-border bg-surface p-4">
            <dt className="text-sm font-bold uppercase tracking-[0.08em] text-primary-strong">
              Age range
            </dt>
            <dd className="mt-1 text-muted">
              {record.minimumAge ?? "—"} to {record.maximumAge ?? "—"}
            </dd>
          </div>
        ) : null}
        {record.employmentType ? (
          <div className="rounded-xl border border-border bg-surface p-4">
            <dt className="text-sm font-bold uppercase tracking-[0.08em] text-primary-strong">
              Employment type
            </dt>
            <dd className="mt-1 text-muted">{record.employmentType}</dd>
          </div>
        ) : null}
        {record.compensationSummary ? (
          <div className="rounded-xl border border-border bg-surface p-4">
            <dt className="text-sm font-bold uppercase tracking-[0.08em] text-primary-strong">
              Compensation
            </dt>
            <dd className="mt-1 whitespace-pre-line text-muted">{record.compensationSummary}</dd>
          </div>
        ) : null}
      </dl>

      {record.inclusionClassification === "GENERAL_UNVERIFIED" &&
      record.disabilityEligibilitySummary ? (
        <section aria-labelledby="opp-inclusion" className="mt-8">
          <h2 id="opp-inclusion" className="text-xl font-bold text-ink">
            Disability inclusion information
          </h2>
          <p className="mt-2 whitespace-pre-line text-muted">
            {record.disabilityEligibilitySummary}
          </p>
        </section>
      ) : null}

      {record.inclusionClassification !== "GENERAL_UNVERIFIED" &&
      record.disabilityEligibilitySummary ? (
        <section aria-labelledby="opp-inclusion" className="mt-8">
          <h2 id="opp-inclusion" className="text-xl font-bold text-ink">
            How inclusion is supported
          </h2>
          <p className="mt-2 whitespace-pre-line text-muted">
            {record.disabilityEligibilitySummary}
          </p>
        </section>
      ) : null}

      {record.eligibilitySummary ? (
        <section aria-labelledby="opp-eligibility" className="mt-8">
          <h2 id="opp-eligibility" className="text-xl font-bold text-ink">
            {messages.eligibilityHeading}
          </h2>
          <p className="mt-2 whitespace-pre-line text-muted">{record.eligibilitySummary}</p>
          <p className="mt-2 text-sm text-muted">
            The external organization makes the final decision; B-SCAN Connect does not guarantee
            eligibility, admission, or employment.
          </p>
        </section>
      ) : null}

      <EvidenceSection sources={record.sources} verification={record.verification} />

      {refs.services.length > 0 || refs.opportunities.length > 1 ? (
        <section aria-labelledby="opp-org-more" className="mt-8 rounded-2xl border border-border bg-surface p-6">
          <h2 id="opp-org-more" className="text-xl font-bold text-ink">
            More from {record.organizationName}
          </h2>
          <h3 className="mt-4 text-sm font-bold uppercase tracking-[0.1em] text-primary-strong">
            {messages.opportunitiesFromOrganization}
          </h3>
          <ul className="mt-2 space-y-1">
            {refs.opportunities
              .filter((opportunity) => opportunity.id !== record.id)
              .map((opportunity) => (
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
          {refs.services.length > 0 ? (
            <>
              <h3 className="mt-5 text-sm font-bold uppercase tracking-[0.1em] text-primary-strong">
                {messages.servicesFromOrganization}
              </h3>
              <ul className="mt-2 space-y-1">
                {refs.services.map((service) => (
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
            </>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
