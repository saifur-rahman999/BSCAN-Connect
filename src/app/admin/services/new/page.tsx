import Link from "next/link";

import { ServiceForm } from "../form";
import { listOrganizationOptions } from "@/lib/admin/organization-service";

export const metadata = { title: "New service" };

export default async function NewServicePage() {
  const organizations = await listOrganizationOptions();

  return (
    <div>
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap gap-2 text-sm text-muted">
          <li>
            <Link href="/admin/services" className="underline hover:text-primary-strong">
              Services
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>New service</li>
        </ol>
      </nav>

      <h2 className="mt-4 text-3xl font-bold tracking-tight text-ink">New service</h2>
      <p className="mt-2 max-w-3xl text-muted">
        Create a draft service belonging to an existing organization.
      </p>

      {organizations.length === 0 ? (
        <p className="mt-6 rounded-xl border border-warning/40 bg-warning-soft p-4 text-warning">
          An organization must exist before a service can be created.{" "}
          <Link href="/admin/organizations/new" className="font-bold underline">
            Create an organization first
          </Link>
          .
        </p>
      ) : (
        <ServiceForm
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
