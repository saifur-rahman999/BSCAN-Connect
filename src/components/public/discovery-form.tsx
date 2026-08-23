import Link from "next/link";

import { EmptyState } from "@/components/ui/empty-state";
import { enMessages } from "@/i18n/messages/en";

const messages = enMessages.publicDiscovery;

function FilterSelect({
  id,
  name,
  label,
  value,
  options,
}: {
  id: string;
  name: string;
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <select
        id={id}
        name={name}
        defaultValue={value}
        className="min-h-11 rounded-md border border-border bg-surface p-2"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export type DiscoveryFilterValues = {
  q: string;
  district: string;
};

/**
 * Progressive-enhancement discovery filter form: a native GET form that works
 * without JavaScript. Vocabularies come only from currently visible records
 * or existing Prisma enums — never invented canonical lists.
 */
export function DiscoveryForm({
  basePath,
  values,
  categories,
  districts,
  showDeliveryMode,
  showCategory,
  opportunityOptions,
}: {
  basePath: string;
  values: DiscoveryFilterValues & {
    category?: string;
    deliveryMode?: string;
    type?: string;
    classification?: string;
    includeClosed?: boolean;
  };
  categories?: readonly string[];
  districts?: readonly string[];
  showDeliveryMode?: boolean;
  showCategory?: boolean;
  opportunityOptions?: boolean;
}) {
  return (
    <form
      method="get"
      action={basePath}
      role="search"
      aria-label={`Search and filter ${basePath.replace("/", "")}`}
      className="mt-6 rounded-xl border border-border bg-surface p-4"
    >
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex min-w-56 flex-1 flex-col gap-1">
          <label htmlFor={`${basePath}-q`} className="text-sm font-medium text-ink">
            {messages.searchLabel}
          </label>
          <input
            id={`${basePath}-q`}
            name="q"
            type="search"
            maxLength={100}
            defaultValue={values.q}
            placeholder={messages.searchPlaceholder}
            className="min-h-11 rounded-md border border-border p-2"
          />
        </div>

        {districts && districts.length > 0 ? (
          <FilterSelect
            id={`${basePath}-district`}
            name="district"
            label={messages.districtLabel}
            value={values.district}
            options={[
              { value: "", label: messages.allDistricts },
              ...districts.map((district) => ({ value: district, label: district })),
            ]}
          />
        ) : null}

        {showCategory && categories && categories.length > 0 ? (
          <FilterSelect
            id={`${basePath}-category`}
            name="category"
            label={messages.categoryLabel}
            value={values.category ?? ""}
            options={[
              { value: "", label: messages.allCategories },
              ...categories.map((category) => ({ value: category, label: category })),
            ]}
          />
        ) : null}

        {showDeliveryMode ? (
          <FilterSelect
            id={`${basePath}-delivery`}
            name="deliveryMode"
            label={messages.deliveryModeLabel}
            value={values.deliveryMode ?? ""}
            options={[
              { value: "", label: messages.allDeliveryModes },
              ...Object.entries(messages.deliveryModeLabels).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />
        ) : null}

        {opportunityOptions ? (
          <>
            <FilterSelect
              id={`${basePath}-type`}
              name="type"
              label={messages.typeLabel}
              value={values.type ?? ""}
              options={[
                { value: "", label: messages.allTypes },
                ...Object.entries(messages.opportunityTypeLabels).map(([value, label]) => ({
                  value,
                  label,
                })),
              ]}
            />
            <FilterSelect
              id={`${basePath}-classification`}
              name="classification"
              label={messages.classificationLabel}
              value={values.classification ?? ""}
              options={[
                { value: "", label: messages.allClassifications },
                ...Object.entries(messages.classificationLabels).map(([value, label]) => ({
                  value,
                  label,
                })),
              ]}
            />
          </>
        ) : null}
      </div>

      {opportunityOptions ? (
        <div className="mt-4">
          <input
            type="checkbox"
            id={`${basePath}-closed`}
            name="closed"
            value="1"
            defaultChecked={values.includeClosed}
            className="h-5 w-5 rounded border-border"
          />
          <label htmlFor={`${basePath}-closed`} className="ml-2 text-sm font-medium text-ink">
            Include opportunities with closed applications
          </label>
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="submit"
          className="inline-flex min-h-11 items-center rounded-md border border-primary bg-primary-soft px-5 py-2 text-sm font-semibold text-primary-strong hover:bg-primary hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {messages.applyFilters}
        </button>
        <Link
          href={basePath}
          className="inline-flex min-h-11 items-center rounded-md border border-border bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-primary-soft"
        >
          {messages.resetFilters}
        </Link>
      </div>
    </form>
  );
}

export function DiscoveryResults({
  count,
  singular,
  plural,
  children,
}: {
  count: number;
  singular: string;
  /** Explicit plural form for irregular nouns (e.g. opportunity/opportunities). */
  plural?: string;
  children: React.ReactNode;
}) {
  const noun = count === 1 ? singular : (plural ?? `${singular}s`);
  if (count === 0) {
    return (
      <div className="mt-6">
        <p role="status" className="text-sm text-muted">
          {`0 ${noun} found.`}
        </p>
        <EmptyState title={messages.noResults} description={messages.noResultsHint} />
      </div>
    );
  }
  return (
    <div className="mt-6">
      <p role="status" className="text-sm text-muted">
        {`${count} ${noun} found.`}
      </p>
      <ul className="mt-3 grid gap-4 md:grid-cols-2">{children}</ul>
    </div>
  );
}

export function RecordCard({
  href,
  title,
  subtitle,
  meta,
  preview,
}: {
  href: string;
  title: string;
  subtitle: string;
  meta: string;
  preview: string;
}) {
  return (
    <li className="h-full">
      <article className="flex h-full flex-col rounded-2xl border border-border bg-surface p-5 shadow-card">
        <h2 className="text-lg font-bold text-ink">
          <Link
            href={href}
            className="text-primary-strong underline decoration-2 underline-offset-2 hover:text-primary"
          >
            {title}
          </Link>
        </h2>
        <p className="mt-1 text-sm font-semibold text-muted">{subtitle}</p>
        <p className="mt-1 text-sm text-muted">{meta}</p>
        <p className="mt-3 line-clamp-3 text-sm text-ink">{preview}</p>
      </article>
    </li>
  );
}
