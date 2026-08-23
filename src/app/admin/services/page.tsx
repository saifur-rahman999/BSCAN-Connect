import Link from "next/link";

import { ContentStatusBadge, contentStatusLabel } from "@/components/admin/content-status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/authorization";
import { contentStatuses } from "@/lib/workflows/status-transitions";
import { listServices } from "@/lib/admin/service-service";

export const metadata = { title: "Services" };

const statusFilterOptions = [
  { value: "", label: "All statuses" },
  ...contentStatuses.map((status) => ({ value: status, label: contentStatusLabel(status) })),
];

export default async function ServicesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; category?: string; organizationId?: string }>;
}) {
  await requireRole("BSCAN_ADMIN", "/admin/services");
  const { status, q, category, organizationId } = await searchParams;
  const validStatus = contentStatuses.find((candidate) => candidate === status);
  const query = typeof q === "string" && q.trim() !== "" ? q.trim() : undefined;
  const categoryFilter = typeof category === "string" && category.trim() !== "" ? category.trim() : undefined;
  const organizationFilter =
    typeof organizationId === "string" && organizationId.trim() !== "" ? organizationId.trim() : undefined;

  const services = await listServices({
    status: validStatus,
    query,
    category: categoryFilter,
    organizationId: organizationFilter,
  });

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-ink">Services</h2>
          <p className="mt-2 max-w-2xl text-muted">
            Durable support services belonging to organizations.
          </p>
        </div>
        <Link
          href="/admin/services/new"
          className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          New service
        </Link>
      </div>

      <form
        method="get"
        className="mt-6 flex flex-wrap items-end gap-4 rounded-xl border border-border bg-surface p-4"
        role="search"
        aria-label="Filter services"
      >
        <label htmlFor="filter-status" className="text-sm font-medium text-ink">Status</label>
        <select id="filter-status" name="status" defaultValue={validStatus ?? ""} className="min-h-[44px] rounded-md border border-border bg-surface p-2">
          {statusFilterOptions.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <label htmlFor="filter-category" className="text-sm font-medium text-ink">Category</label>
        <input
          id="filter-category"
          name="category"
          type="search"
          defaultValue={categoryFilter ?? ""}
          placeholder="e.g. SKILLS_TRAINING"
          className="min-h-[44px] rounded-md border border-border p-2"
        />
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
          href="/admin/services"
          className="inline-flex min-h-[44px] items-center rounded-md border border-border bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-primary-soft"
        >
          Reset
        </Link>
      </form>

      <p className="mt-4 text-sm text-muted" role="status">
        {services.length} service{services.length === 1 ? "" : "s"} found.
      </p>

      {services.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No services match these filters"
            description="Try clearing the filters, or create a draft service belonging to one of your organizations."
            action={
              <Link
                href="/admin/services/new"
                className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-strong"
              >
                New service
              </Link>
            }
          />
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-2xl border border-border bg-surface">
          <table className="w-full min-w-[46rem] text-left text-sm">
            <caption className="sr-only">Services with organization, status, and last update time</caption>
            <thead className="border-b border-border bg-page">
              <tr>
                <th scope="col" className="px-4 py-3 font-bold text-ink">Title</th>
                <th scope="col" className="px-4 py-3 font-bold text-ink">Organization</th>
                <th scope="col" className="px-4 py-3 font-bold text-ink">Category</th>
                <th scope="col" className="px-4 py-3 font-bold text-ink">Status</th>
                <th scope="col" className="px-4 py-3 font-bold text-ink">Updated</th>
              </tr>
            </thead>
            <tbody>
              {services.map((service) => (
                <tr key={service.id} className="border-b border-border last:border-b-0">
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/services/${service.id}`}
                      className="font-semibold text-primary-strong underline decoration-2 underline-offset-2 hover:text-primary"
                    >
                      {service.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-muted">{service.organizationName}</td>
                  <td className="px-4 py-3 text-muted">{service.category}</td>
                  <td className="px-4 py-3"><ContentStatusBadge status={service.status} /></td>
                  <td className="px-4 py-3 text-muted">
                    <time dateTime={service.updatedAt}>
                      {new Date(service.updatedAt).toISOString().slice(0, 10)}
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
