import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { EvidenceSection } from "@/components/public/evidence-section";
import { SaveControls } from "@/components/public/save-controls";
import { enMessages } from "@/i18n/messages/en";
import { getCurrentUser } from "@/lib/auth/current-user";
import {
  getPublicOrganizationByKey,
  listVisibleOrganizationRefs,
} from "@/lib/public/public-repository";
import { isRecordSavedForUser } from "@/lib/saved/saved-service";

const messages = enMessages.publicDiscovery;

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const record = await getPublicOrganizationByKey({ slug });
  return { title: record ? record.name : "Organization" };
}

export default async function OrganizationDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const record = await getPublicOrganizationByKey({ slug });
  if (!record) {
    notFound();
  }

  const sessionUser = await getCurrentUser();
  const isPwdUser = sessionUser?.role === "PWD_USER";
  const [refs, savedInitially] = await Promise.all([
    listVisibleOrganizationRefs(record.id),
    isPwdUser && sessionUser
      ? isRecordSavedForUser(sessionUser.id, "ORGANIZATION", record.id)
      : Promise.resolve(false),
  ]);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary">
        Organization{record.organizationType ? ` · ${record.organizationType}` : ""}
      </p>
      <h1 className="mt-2 text-4xl font-bold tracking-tight text-ink">{record.name}</h1>
      {record.district || record.division ? (
        <p className="mt-3 text-lg text-muted">
          {[record.upazila, record.district, record.division].filter(Boolean).join(", ")}
        </p>
      ) : null}

      <div className="mt-8">
        <SaveControls
          itemType="ORGANIZATION"
          targetId={record.id}
          initiallySaved={savedInitially}
          isAuthenticated={!!sessionUser}
          isPwdUser={isPwdUser}
          returnTo={`/organizations/${record.slug}`}
        />
      </div>

      <section aria-labelledby="org-about" className="mt-10">
        <h2 id="org-about" className="text-xl font-bold text-ink">
          {messages.organizationSection}
        </h2>
        <p className="mt-2 whitespace-pre-line text-muted">{record.description}</p>
        {record.serviceAreaSummary ? (
          <p className="mt-3 whitespace-pre-line text-muted">{record.serviceAreaSummary}</p>
        ) : null}
      </section>

      {record.websiteUrl ? (
        <p className="mt-6">
          <a
            href={record.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all font-semibold text-primary-strong underline decoration-2 underline-offset-2 hover:text-primary"
          >
            {messages.websiteLabel}
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </p>
      ) : null}

      {record.accessibilitySummary ? (
        <section aria-labelledby="org-accessibility" className="mt-8">
          <h2 id="org-accessibility" className="text-xl font-bold text-ink">
            {messages.accessibilitySummaryHeading}
          </h2>
          <p className="mt-2 whitespace-pre-line text-muted">{record.accessibilitySummary}</p>
        </section>
      ) : null}

      {record.contacts.length > 0 ? (
        <section aria-labelledby="org-contacts" className="mt-8">
          <h2 id="org-contacts" className="text-xl font-bold text-ink">
            {messages.publicContactsHeading}
          </h2>
          <ul className="mt-3 space-y-3">
            {record.contacts.map((contact) => (
              <li key={`${contact.name}-${contact.roleTitle ?? ""}`} className="text-sm text-muted">
                <span className="font-bold text-ink">{contact.name}</span>
                {contact.roleTitle ? ` — ${contact.roleTitle}` : ""}
                {contact.email ? (
                  <>
                    {" · "}
                    <a
                      href={`mailto:${contact.email}`}
                      className="break-all font-semibold text-primary-strong underline decoration-2 underline-offset-2 hover:text-primary"
                    >
                      {contact.email}
                    </a>
                  </>
                ) : null}
                {contact.phone ? (
                  <>
                    {" · "}
                    <span>{contact.phone}</span>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <EvidenceSection sources={record.sources} verification={record.verification} />

      <section aria-labelledby="org-services" className="mt-8">
        <h2 id="org-services" className="text-xl font-bold text-ink">
          {messages.servicesFromOrganization}
        </h2>
        {refs.services.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No published services right now.</p>
        ) : (
          <ul className="mt-3 space-y-1">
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
        )}
      </section>

      <section aria-labelledby="org-opportunities" className="mt-8">
        <h2 id="org-opportunities" className="text-xl font-bold text-ink">
          {messages.opportunitiesFromOrganization}
        </h2>
        {refs.opportunities.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No published opportunities right now.</p>
        ) : (
          <ul className="mt-3 space-y-1">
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
      </section>
    </div>
  );
}
