import Link from "next/link";

import { OpportunityForm } from "../form";
import { listOrganizationOptions } from "@/lib/admin/organization-service";

export const metadata = { title: "New opportunity" };

export default async function NewOpportunityPage() {
  const organizations = await listOrganizationOptions();

  return (
    <div>
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap gap-2 text-sm text-muted">
          <li>
            <Link href="/admin/opportunities" className="underline hover:text-primary-strong">
              Opportunities
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>New opportunity</li>
        </ol>
      </nav>

      <h2 className="mt-4 text-3xl font-bold tracking-tight text-ink">New opportunity</h2>
      <p className="mt-2 max-w-3xl text-muted">
        Create a draft employment, education, training, or scholarship
        opportunity belonging to an existing organization.
      </p>

      {organizations.length === 0 ? (
        <p className="mt-6 rounded-xl border border-warning/40 bg-warning-soft p-4 text-warning">
          An organization must exist before an opportunity can be created.{" "}
          <Link href="/admin/organizations/new" className="font-bold underline">
            Create an organization first
          </Link>
          .
        </p>
      ) : (
        <OpportunityForm
          mode="create"
          organizations={organizations.map((organization) => ({
            id: organization.id,
            name: organization.name,
          }))}
        />
      )}
    </div>
  );
}
