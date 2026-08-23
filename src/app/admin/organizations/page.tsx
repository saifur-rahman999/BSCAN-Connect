import Link from "next/link";

import { ContentStatusBadge } from "@/components/admin/content-status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/authorization";
import { contentStatuses } from "@/lib/workflows/status-transitions";
import { contentStatusLabel } from "@/components/admin/content-status-badge";
import { listOrganizations } from "@/lib/admin/organization-service";

export const metadata = { title: "Organizations" };

const statusFilterOptions = [
  { value: "", label: "All statuses" },
  ...contentStatuses.map((status) => ({ value: status, label: contentStatusLabel(status) })),
];

export default async function OrganizationsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  await requireRole("BSCAN_ADMIN", "/admin/organizations");
  const { status, q } = await searchParams;
  const validStatus = contentStatuses.find((candidate) => candidate === status);
  const query = typeof q === "string" && q.trim() !== "" ? q.trim() : undefined;

  const organizations = await listOrganizations({ status: validStatus, query });

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-ink">Organizations</h2>
          <p className="mt-2 max-w-2xl text-muted">
            Provider records with contacts, evidence, verification history, and
            publication control.
          </p>
        </div>
        <Link
          href="/admin/organizations/new"
          className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          New organization
        </Link>
      </div>

      <form method="get" className="mt-6 flex flex-wrap items-end gap-4 rounded-xl border border-border bg-surface p-4" role="search" aria-label="Filter organizations">
        <label htmlFor="filter-status" className="text-sm font-medium text-ink">
          Status
        </label>
        <select
          id="filter-status"
          name="status"
          defaultValue={validStatus ?? ""}
          className="min-h-[44px] rounded-md border border-border bg-surface p-2"
        >
          {statusFilterOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <label htmlFor="filter-q" className="text-sm font-medium text-ink">
          Search
        </label>
        <input
          id="filter-q"
          name="q"
          type="search"
          defaultValue={query ?? ""}
          placeholder="Name, district, or type"
          className="min-h-[44px] min-w-52 flex-1 rounded-md border border-border p-2"
        />
        <button
          type="submit"
          className="inline-flex min-h-[44px] items-center rounded-md border border-primary bg-primary-soft px-5 py-2 text-sm font-semibold text-primary-strong hover:bg-primary hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Apply filters
        </button>
        <Link
          href="/admin/organizations"
          className="inline-flex min-h-[44px] items-center rounded-md border border-border bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-primary-soft"
        >
          Reset
        </Link>
      </form>

      <p className="mt-4 text-sm text-muted" role="status">
        {organizations.length} organization{organizations.length === 1 ? "" : "s"} found.
      </p>

      {organizations.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No organizations match these filters"
            description="Try clearing the filters, or create the first draft organization for this demonstration environment."
            action={
              <Link
                href="/admin/organizations/new"
                className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-strong"
              >
                New organization
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-border bg-surface">
          <table className="w-full min-w-[42rem] text-left text-sm">
            <caption className="sr-only">Organizations with status and last update time</caption>
            <thead className="border-b border-border bg-page">
              <tr>
                <th scope="col" className="px-4 py-3 font-bold text-ink">Name</th>
                <th scope="col" className="px-4 py-3 font-bold text-ink">Type</th>
                <th scope="col" className="px-4 py-3 font-bold text-ink">District</th>
                <th scope="col" className="px-4 py-3 font-bold text-ink">Status</th>
                <th scope="col" className="px-4 py-3 font-bold text-ink">Updated</th>
              </tr>
            </thead>
            <tbody>
              {organizations.map((organization) => (
                <tr key={organization.id} className="border-b border-border last:border-b-0">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/organizations/${organization.id}`}
                      className="font-semibold text-primary-strong underline decoration-2 underline-offset-2 hover:text-primary"
                    >
                      {organization.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted">{organization.organizationType ?? "Not recorded"}</td>
                  <td className="px-4 py-3 text-muted">{organization.district ?? "Not recorded"}</td>
                  <td className="px-4 py-3"><ContentStatusBadge status={organization.status} /></td>
                  <td className="px-4 py-3 text-muted">
                    <time dateTime={organization.updatedAt}>
                      {new Date(organization.updatedAt).toISOString().slice(0, 10)}
                    </time>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
