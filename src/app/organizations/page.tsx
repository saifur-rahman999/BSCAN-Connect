import type { Metadata } from "next";

import {
  DiscoveryForm,
  DiscoveryResults,
  RecordCard,
} from "@/components/public/discovery-form";
import { enMessages } from "@/i18n/messages/en";
import {
  listPublicDistricts,
  listPublicOrganizations,
} from "@/lib/public/public-repository";
import { parsePublicOrganizationParams } from "@/lib/public/search-params";

export const metadata: Metadata = { title: "Organizations" };

export default async function OrganizationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const filters = parsePublicOrganizationParams(raw);
  const districts = await listPublicDistricts();

  const safeDistrict =
    filters.district === "" || districts.includes(filters.district) ? filters.district : "";

  const organizations = await listPublicOrganizations({
    q: filters.q,
    district: safeDistrict,
  });

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary">
        Organization discovery
      </p>
      <h1 className="mt-2 text-4xl font-bold tracking-tight text-ink sm:text-5xl">
        {enMessages.publicDiscovery.organizationsTitle}
      </h1>
      <p className="mt-4 max-w-3xl text-lg text-muted">
        Verified organizations with published services and opportunities. Only currently
        verified records appear here.
      </p>

      <DiscoveryForm basePath="/organizations" values={filters} districts={districts} />

      <DiscoveryResults count={organizations.length} singular="organization">
        {organizations.map((organization) => (
          <RecordCard
            key={organization.id}
            href={`/organizations/${organization.slug}`}
            title={organization.name}
            subtitle={organization.organizationType ?? "Organization"}
            meta={organization.district ?? ""}
            preview={organization.descriptionPreview}
          />
        ))}
      </DiscoveryResults>
    </div>
  );
}
