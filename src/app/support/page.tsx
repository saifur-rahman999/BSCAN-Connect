import type { Metadata } from "next";

import {
  DiscoveryForm,
  DiscoveryResults,
  RecordCard,
} from "@/components/public/discovery-form";
import { enMessages } from "@/i18n/messages/en";
import {
  listPublicDistricts,
  listPublicServiceCategories,
  listPublicServices,
} from "@/lib/public/public-repository";
import { parsePublicServiceParams } from "@/lib/public/search-params";

export const metadata: Metadata = { title: "Find Support" };

export default async function SupportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const filters = parsePublicServiceParams(raw);
  const [districts, categories] = await Promise.all([
    listPublicDistricts(),
    listPublicServiceCategories(),
  ]);

  // Open-vocabulary filters are checked against the visible vocabulary so an
  // arbitrary query value can never probe the database directly.
  const safeDistrict =
    filters.district === "" || districts.includes(filters.district) ? filters.district : "";
  const safeCategory =
    filters.category === "" || categories.includes(filters.category) ? filters.category : "";

  const services = await listPublicServices({
    q: filters.q,
    district: safeDistrict,
    category: safeCategory,
    deliveryMode: filters.deliveryMode,
  });

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary">Service discovery</p>
      <h1 className="mt-2 text-4xl font-bold tracking-tight text-ink sm:text-5xl">
        {enMessages.publicDiscovery.supportTitle}
      </h1>
      <p className="mt-4 max-w-3xl text-lg text-muted">
        Explore verified organizations and their published services. Every listing shows its
        sources and verification status; nothing here is a guarantee of service.
      </p>

      <DiscoveryForm
        basePath="/support"
        values={filters}
        districts={districts}
        categories={categories}
        showCategory
        showDeliveryMode
      />

      <DiscoveryResults count={services.length} singular="service">
        {services.map((service) => (
          <RecordCard
            key={service.id}
            href={`/support/${service.slug}`}
            title={service.title}
            subtitle={service.organizationName}
            meta={`${service.category} · ${
              enMessages.publicDiscovery.deliveryModeLabels[service.deliveryMode]
            }${service.district ? ` · ${service.district}` : ""}`}
            preview={service.summaryPreview}
          />
        ))}
      </DiscoveryResults>
    </div>
  );
}
