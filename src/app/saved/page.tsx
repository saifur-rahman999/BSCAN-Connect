import type { Metadata } from "next";
import Link from "next/link";

import { SaveControls } from "@/components/public/save-controls";
import { enMessages } from "@/i18n/messages/en";
import { requireSavedItemsAccess } from "@/lib/saved/authorization";
import {
  getPublicOpportunityByKey,
  getPublicOrganizationByKey,
  getPublicServiceByKey,
} from "@/lib/public/public-repository";
import { listSavedItemSummaries } from "@/lib/saved/saved-service";
import type {
  PublicOpportunityDetailDTO,
  PublicOrganizationDetailDTO,
  PublicServiceDetailDTO,
} from "@/lib/public/public-projections";

export const metadata: Metadata = { title: "Saved" };

const unavailableNotice = "This saved item is currently unavailable.";

type OrgRow = { savedItemId: string; organization: PublicOrganizationDetailDTO };
type ServiceRow = { savedItemId: string; service: PublicServiceDetailDTO };
type OpportunityRow = { savedItemId: string; opportunity: PublicOpportunityDetailDTO };
type UnavailableRow = {
  savedItemId: string;
  unavailable: true;
  itemType: "ORGANIZATION" | "SERVICE" | "OPPORTUNITY";
  targetId: string;
};

function UnavailableCard({ row }: { row: UnavailableRow }) {
  return (
    <li className="rounded-2xl border border-dashed border-border bg-page p-5">
      <p className="font-semibold text-ink">{unavailableNotice}</p>
      <p className="mt-1 text-sm text-muted">
        The record may be under review or archived. You can remove it from your saved items.
      </p>
      <div className="mt-3">
        <SaveControls
          itemType={row.itemType}
          targetId={row.targetId}
          initiallySaved
          isAuthenticated
          isPwdUser
          returnTo="/saved"
        />
      </div>
    </li>
  );
}

export default async function SavedPage() {
  await requireSavedItemsAccess("/saved");
  const summaries = await listSavedItemSummaries();

  const organizations: (OrgRow | UnavailableRow)[] = [];
  const services: (ServiceRow | UnavailableRow)[] = [];
  const opportunities: (OpportunityRow | UnavailableRow)[] = [];

  for (const summary of summaries) {
    if (!summary.available || !summary.targetId) {
      const row: UnavailableRow = {
        savedItemId: summary.savedItemId,
        unavailable: true,
        itemType: summary.itemType,
        targetId: summary.targetId ?? "",
      };
      if (summary.itemType === "ORGANIZATION") organizations.push(row);
      else if (summary.itemType === "SERVICE") services.push(row);
      else opportunities.push(row);
      continue;
    }

    if (summary.itemType === "ORGANIZATION") {
      const record = await getPublicOrganizationByKey({ id: summary.targetId });
      if (!record) {
        organizations.push({
          savedItemId: summary.savedItemId,
          unavailable: true,
          itemType: "ORGANIZATION",
          targetId: summary.targetId,
        });
      } else {
        organizations.push({ savedItemId: summary.savedItemId, organization: record });
      }
    } else if (summary.itemType === "SERVICE") {
      const record = await getPublicServiceByKey({ id: summary.targetId });
      if (!record) {
        services.push({
          savedItemId: summary.savedItemId,
          unavailable: true,
          itemType: "SERVICE",
          targetId: summary.targetId,
        });
      } else {
        services.push({ savedItemId: summary.savedItemId, service: record });
      }
    } else {
      const record = await getPublicOpportunityByKey({ id: summary.targetId });
      if (!record) {
        opportunities.push({
          savedItemId: summary.savedItemId,
          unavailable: true,
          itemType: "OPPORTUNITY",
          targetId: summary.targetId,
        });
      } else {
        opportunities.push({ savedItemId: summary.savedItemId, opportunity: record });
      }
    }
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <h1 className="text-4xl font-bold tracking-tight text-ink">Saved</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">
        Your private shortlist. Saved items are visible only to you and are never shared with
        listed organizations.
      </p>

      <section aria-labelledby="saved-orgs" className="mt-10">
        <h2 id="saved-orgs" className="text-2xl font-bold text-ink">
          Organizations ({organizations.length})
        </h2>
        {organizations.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No saved organizations yet.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {organizations.map((row) =>
              "organization" in row ? (
                <li key={row.savedItemId} className="rounded-2xl border border-border bg-surface p-5">
                  <Link
                    href={`/organizations/${row.organization.slug}`}
                    className="text-lg font-bold text-primary-strong underline decoration-2 underline-offset-2 hover:text-primary"
                  >
                    {row.organization.name}
                  </Link>
                  <div className="mt-3">
                    <SaveControls
                      itemType="ORGANIZATION"
                      targetId={row.organization.id}
                      initiallySaved
                      isAuthenticated
                      isPwdUser
                      returnTo="/saved"
                    />
                  </div>
                </li>
              ) : (
                <UnavailableCard key={row.savedItemId} row={row} />
              ),
            )}
          </ul>
        )}
      </section>

      <section aria-labelledby="saved-services" className="mt-10">
        <h2 id="saved-services" className="text-2xl font-bold text-ink">
          Services ({services.length})
        </h2>
        {services.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No saved services yet.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {services.map((row) =>
              "service" in row ? (
                <li key={row.savedItemId} className="rounded-2xl border border-border bg-surface p-5">
                  <Link
                    href={`/support/${row.service.slug}`}
                    className="text-lg font-bold text-primary-strong underline decoration-2 underline-offset-2 hover:text-primary"
                  >
                    {row.service.title}
                  </Link>
                  <p className="mt-1 text-sm text-muted">{row.service.organizationName}</p>
                  <div className="mt-3">
                    <SaveControls
                      itemType="SERVICE"
                      targetId={row.service.id}
                      initiallySaved
                      isAuthenticated
                      isPwdUser
                      returnTo="/saved"
                    />
                  </div>
                </li>
              ) : (
                <UnavailableCard key={row.savedItemId} row={row} />
              ),
            )}
          </ul>
        )}
      </section>

      <section aria-labelledby="saved-opportunities" className="mt-10">
        <h2 id="saved-opportunities" className="text-2xl font-bold text-ink">
          Opportunities ({opportunities.length})
        </h2>
        {opportunities.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No saved opportunities yet.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {opportunities.map((row) =>
              "opportunity" in row ? (
                <li key={row.savedItemId} className="rounded-2xl border border-border bg-surface p-5">
                  <Link
                    href={`/opportunities/${row.opportunity.slug}`}
                    className="text-lg font-bold text-primary-strong underline decoration-2 underline-offset-2 hover:text-primary"
                  >
                    {row.opportunity.title}
                  </Link>
                  <p className="mt-1 text-sm text-muted">{row.opportunity.organizationName}</p>
                  {row.opportunity.isClosed ? (
                    <p className="mt-1 text-sm font-semibold text-error">
                      {enMessages.publicDiscovery.closedApplications}
                    </p>
                  ) : null}
                  <div className="mt-3">
                    <SaveControls
                      itemType="OPPORTUNITY"
                      targetId={row.opportunity.id}
                      initiallySaved
                      isAuthenticated
                      isPwdUser
                      returnTo="/saved"
                    />
                  </div>
                </li>
              ) : (
                <UnavailableCard key={row.savedItemId} row={row} />
              ),
            )}
          </ul>
        )}
      </section>
    </div>
  );
}
