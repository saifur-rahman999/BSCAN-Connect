import Link from "next/link";

import { ContentStatusBadge, contentStatusLabel } from "@/components/admin/content-status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/authorization";
import { contentStatuses } from "@/lib/workflows/status-transitions";
import {
  generalUnverifiedLabel,
} from "@/lib/admin/publication-guard";
import { listOpportunities } from "@/lib/admin/opportunity-service";

export const metadata = { title: "Opportunities" };

const statusFilterOptions = [
  { value: "", label: "All statuses" },
  ...contentStatuses.map((status) => ({ value: status, label: contentStatusLabel(status) })),
];

const typeFilterOptions = [
  { value: "", label: "All types" },
  { value: "EMPLOYMENT", label: "Employment" },
  { value: "EDUCATION", label: "Education" },
  { value: "TRAINING", label: "Training" },
  { value: "SCHOLARSHIP", label: "Scholarship" },
];

const classificationLabels: Record<string, string> = {
  PWD_RESERVED: "Reserved for persons with disabilities",
  EXPLICITLY_INCLUSIVE: "Explicitly inclusive",
  GENERAL_UNVERIFIED: generalUnverifiedLabel,
};

function formatDeadline(iso: string | null) {
  if (!iso) return "No deadline";
  return new Date(iso).toISOString().slice(0, 10);
}

export default async function OpportunitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; type?: string; organizationId?: string }>;
}) {
  await requireRole("BSCAN_ADMIN", "/admin/opportunities");
  const { status, q, type, organizationId } = await searchParams;
  const validStatus = contentStatuses.find((candidate) => candidate === status);
  const query = typeof q === "string" && q.trim() !== "" ? q.trim() : undefined;
  const typeFilter = typeof type === "string" && type.trim() !== "" ? type.trim() : undefined;
  const organizationFilter =
    typeof organizationId === "string" && organizationId.trim() !== "" ? organizationId.trim() : undefined;

  const opportunities = await listOpportunities({
    status: validStatus,
    query,
    type: typeFilter,
    organizationId: organizationFilter,
  });

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-ink">Opportunities</h2>
          <p className="mt-2 max-w-2xl text-muted">
            Employment, education, training, and scholarship opportunities
            belonging to organizations.
          </p>
        </div>
        <Link
          href="/admin/opportunities/new"
          className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          New opportunity
        </Link>
      </div>

      <form
        method="get"
        className="mt-6 flex flex-wrap items-end gap-4 rounded-xl border border-border bg-surface p-4"
        role="search"
        aria-label="Filter opportunities"
      >
        <label htmlFor="filter-status" className="text-sm font-medium text-ink">Status</label>
        <select id="filter-status" name="status" defaultValue={validStatus ?? ""} className="min-h-[44px] rounded-md border border-border bg-surface p-2">
          {statusFilterOptions.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <label htmlFor="filter-type" className="text-sm font-medium text-ink">Type</label>
        <select id="filter-type" name="type" defaultValue={typeFilter ?? ""} className="min-h-[44px] rounded-md border border-border bg-surface p-2">
          {typeFilterOptions.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <label htmlFor="filter-q" className="text-sm font-medium text-ink">Search</label>
        <input
          id="filter-q"
          name="q"
          type="search"
          defaultValue={query ?? ""}
          placeholder="Title or summary"
          className="min-h-[44px] min-w-48 flex-1 rounded-md border border-border p-2"
        />
        {organizationFilter ? <input type="hidden" name="organizationId" value={organizationFilter} /> : null}
        <button
          type="submit"
          className="inline-flex min-h-[44px] items-center rounded-md border border-primary bg-primary-soft px-5 py-2 text-sm font-semibold text-primary-strong hover:bg-primary hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Apply filters
        </button>
        <Link
          href="/admin/opportunities"
          className="inline-flex min-h-[44px] items-center rounded-md border border-border bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-primary-soft"
        >
          Reset
        </Link>
      </form>

      <p className="mt-4 text-sm text-muted" role="status">
        {opportunities.length} opportunit{opportunities.length === 1 ? "y" : "ies"} found.
      </p>

      {opportunities.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No opportunities match these filters"
            description="Try clearing the filters, or create a draft opportunity belonging to one of your organizations."
            action={
              <Link
                href="/admin/opportunities/new"
                className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-strong"
              >
                New opportunity
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-border bg-surface">
          <table className="w-full min-w-[48rem] text-left text-sm">
            <caption className="sr-only">Opportunities with type, classification, deadline, and status</caption>
            <thead className="border-b border-border bg-page">
              <tr>
                <th scope="col" className="px-4 py-3 font-bold text-ink">Title</th>
                <th scope="col" className="px-4 py-3 font-bold text-ink">Organization</th>
                <th scope="col" className="px-4 py-3 font-bold text-ink">Type</th>
                <th scope="col" className="px-4 py-3 font-bold text-ink">Inclusion</th>
                <th scope="col" className="px-4 py-3 font-bold text-ink">Deadline</th>
                <th scope="col" className="px-4 py-3 font-bold text-ink">Status</th>
              </tr>
            </thead>
            <tbody>
              {opportunities.map((opportunity) => (
                <tr key={opportunity.id} className="border-b border-border last:border-b-0">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/opportunities/${opportunity.id}`}
                      className="font-semibold text-primary-strong underline decoration-2 underline-offset-2 hover:text-primary"
                    >
                      {opportunity.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted">{opportunity.organizationName}</td>
                  <td className="px-4 py-3 text-muted">
                    {opportunity.type.charAt(0) + opportunity.type.slice(1).toLowerCase()}
                  </td>
                  <td className="px-4 py-3 text-muted">
                    {classificationLabels[opportunity.inclusionClassification]}
                  </td>
                  <td className="px-4 py-3 text-muted">{formatDeadline(opportunity.deadline)}</td>
                  <td className="px-4 py-3"><ContentStatusBadge status={opportunity.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
