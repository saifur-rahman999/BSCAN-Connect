import type { Metadata } from "next";

import {
  DiscoveryForm,
  DiscoveryResults,
  RecordCard,
} from "@/components/public/discovery-form";
import { enMessages } from "@/i18n/messages/en";
import {
  listPublicDistricts,
  listPublicOpportunities,
} from "@/lib/public/public-repository";
import { parsePublicOpportunityParams } from "@/lib/public/search-params";

export const metadata: Metadata = { title: "Opportunities" };

export default async function OpportunitiesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const filters = parsePublicOpportunityParams(raw);
  const districts = await listPublicDistricts();

  const safeDistrict =
    filters.district === "" || districts.includes(filters.district) ? filters.district : "";

  const opportunities = await listPublicOpportunities({
    q: filters.q,
    district: safeDistrict,
    type: filters.type,
    classification: filters.classification,
    deliveryMode: filters.deliveryMode,
    includeClosed: filters.includeClosed,
  });

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary">
        Opportunity discovery
      </p>
      <h1 className="mt-2 text-4xl font-bold tracking-tight text-ink sm:text-5xl">
        {enMessages.publicDiscovery.opportunitiesTitle}
      </h1>
      <p className="mt-4 max-w-3xl text-lg text-muted">
        Published employment, education, training, and scholarship records with evidence-based
        disability-inclusion labels. Deadlines follow Bangladesh local time; nothing here is a
        guarantee of admission or employment.
      </p>

      <DiscoveryForm
        basePath="/opportunities"
        values={filters}
        districts={districts}
        showDeliveryMode
        opportunityOptions
      />

      <DiscoveryResults
        count={opportunities.length}
        singular="opportunity"
        plural="opportunities"
      >
        {opportunities.map((opportunity) => (
          <RecordCard
            key={opportunity.id}
            href={`/opportunities/${opportunity.slug}`}
            title={opportunity.title}
            subtitle={opportunity.organizationName}
            meta={`${enMessages.publicDiscovery.opportunityTypeLabels[opportunity.type]} · ${
              enMessages.publicDiscovery.classificationLabels[
                opportunity.inclusionClassification
              ]
            }${
              opportunity.deadlineDate
                ? ` · ${enMessages.publicDiscovery.deadlineLabel}: ${opportunity.deadlineDate}`
                : ""
            }`}
            preview={opportunity.summaryPreview}
          />
        ))}
      </DiscoveryResults>
    </div>
  );
}
