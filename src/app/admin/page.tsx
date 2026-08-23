import Link from "next/link";

import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/authorization";

const adminAreas = [
  {
    href: "/admin/organizations",
    title: "Organizations",
    description:
      "Create and maintain provider records with contacts, service-area summaries, accessibility summaries, source evidence, verification history, and publication control.",
  },
  {
    href: "/admin/services",
    title: "Services",
    description:
      "Manage durable support services that belong to an organization, including category, delivery method, eligibility, accessibility information, evidence, and publication.",
  },
  {
    href: "/admin/opportunities",
    title: "Opportunities",
    description:
      "Manage employment, education, training, and scholarship opportunities with inclusion classification, deadlines interpreted in Bangladesh time, evidence, and publication.",
  },
] as const;

export default async function AdminPage() {
  await requireRole("BSCAN_ADMIN", "/admin");

  return (
    <div className="space-y-10">
      <section aria-labelledby="admin-overview-heading">
        <h2 id="admin-overview-heading" className="text-2xl font-bold text-ink">
          Content management overview
        </h2>
        <p className="mt-2 max-w-3xl text-muted">
          Records move through a review lifecycle: Draft, Under review, Published,
          Needs review, and Archived. Publishing requires at least one safe source
          reference and a successful verification with a future next-review date.
          There is no deletion: archiving keeps history available to
          administrators only.
        </p>
      </section>

      <div className="grid gap-6 md:grid-cols-1 xl:grid-cols-3">
        {adminAreas.map((area) => (
          <Card key={area.href} title={area.title} headingLevel="h3">
            <p>{area.description}</p>
            <p className="mt-4">
              <Link
                href={area.href}
                className="inline-flex min-h-11 items-center rounded-md border border-primary bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                Manage {area.title.toLowerCase()}
              </Link>
            </p>
          </Card>
        ))}
      </div>

      <EmptyState
        title="Scope reminder"
        description="Public discovery, matching, referrals, applications, importing, and user management are intentionally out of scope for this phase. All listed content is fictional demonstration data until researched records are imported through a later reviewed workflow."
      />
    </div>
  );
}
