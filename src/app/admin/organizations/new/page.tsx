import Link from "next/link";

import { OrganizationForm } from "../form";

export const metadata = { title: "New organization" };

export default function NewOrganizationPage() {
  return (
    <div>
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap gap-2 text-sm text-muted">
          <li>
            <Link href="/admin/organizations" className="underline hover:text-primary-strong">
              Organizations
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>New organization</li>
        </ol>
      </nav>

      <h2 className="mt-4 text-3xl font-bold tracking-tight text-ink">
        New organization
      </h2>
      <p className="mt-2 max-w-3xl text-muted">
        Create a new draft organization. Use clearly fictional demonstration
        details unless the record comes from a reviewed source.
      </p>

      <OrganizationForm mode="create" />
    </div>
  );
}
