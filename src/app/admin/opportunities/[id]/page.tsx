import Link from "next/link";

import { ContentStatusBadge } from "@/components/admin/content-status-badge";
import { NoticeBanner } from "@/components/admin/notice-banner";
import { StatusTransitionControls } from "@/components/admin/status-transition-controls";
import {
  AddSourceForm,
  AddVerificationForm,
  RemoveSourceButton,
} from "@/components/admin/evidence-forms";
import { buildTransitionOptions } from "@/components/admin/transitions";
import { Card } from "@/components/ui/card";
import {
  addOpportunitySourceAction,
  addOpportunityVerificationAction,
  changeOpportunityStatusAction,
  removeOpportunitySourceAction,
} from "../actions";
import { getOpportunityDetail, sourceMutationPolicy } from "@/lib/admin/opportunity-service";
import { inclusionClassificationLabels } from "@/lib/admin/publication-guard";

export const metadata = { title: "Opportunity details" };

function formatDate(iso: string | null) {
  if (!iso) return "Not recorded";
  return new Date(iso).toISOString().slice(0, 10);
}

const deliveryLabels: Record<string, string> = {
  IN_PERSON: "In person",
  REMOTE: "Remote / online",
  HYBRID: "Hybrid",
  NOT_SPECIFIED: "Not specified",
};

export default async function OpportunityDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  const { id } = await params;
  const { notice } = await searchParams;
  const opportunity = await getOpportunityDetail(id);
  const policy = sourceMutationPolicy({
    status: opportunity.status,
    publishedAt: opportunity.publishedAt ? new Date(opportunity.publishedAt) : null,
  });

  return (
    <div className="space-y-8">
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap gap-2 text-sm text-muted">
          <li>
            <Link href="/admin/opportunities" className="underline hover:text-primary-strong">Opportunities</Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>{opportunity.title}</li>
        </ol>
      </nav>

      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-3xl font-bold tracking-tight text-ink">{opportunity.title}</h2>
          <ContentStatusBadge status={opportunity.status} />
        </div>
        <p className="text-sm text-muted">
          Slug (permanent): <code className="rounded bg-page px-1.5 py-0.5">{opportunity.slug}</code> · Belongs to{" "}
          <Link href={`/admin/organizations/${opportunity.organizationId}`} className="font-semibold underline">
            {opportunity.organizationName}
          </Link>{" "}
          · Created {formatDate(opportunity.createdAt)} · Updated {formatDate(opportunity.updatedAt)}
          {opportunity.publishedAt ? ` · First published ${formatDate(opportunity.publishedAt)}` : ""}
        </p>
      </header>

      <NoticeBanner notice={notice} />

      <div className="flex flex-wrap gap-4">
        <Link
          href={`/admin/opportunities/${opportunity.id}/edit`}
          className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Edit opportunity
        </Link>
      </div>

      <Card title="Opportunity details" headingLevel="h3">
        <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          <div>
            <dt className="font-bold text-ink">Type</dt>
            <dd>{opportunity.type.charAt(0) + opportunity.type.slice(1).toLowerCase()}</dd>
          </div>
          <div>
            <dt className="font-bold text-ink">Inclusion classification</dt>
            <dd>{inclusionClassificationLabels[opportunity.inclusionClassification]}</dd>
          </div>
          <div>
            <dt className="font-bold text-ink">Deadline (Bangladesh time)</dt>
            <dd>
              {opportunity.deadlineDate ?? "No deadline"}
              {opportunity.deadlineDate ? " — the deadline day itself remains open" : ""}
            </dd>
          </div>
          <div>
            <dt className="font-bold text-ink">Active from</dt>
            <dd>{opportunity.activeFromDeadlineDate ?? "Not recorded"}</dd>
          </div>
          <div>
            <dt className="font-bold text-ink">Delivery method</dt>
            <dd>{deliveryLabels[opportunity.deliveryMode] ?? opportunity.deliveryMode}</dd>
          </div>
          <div>
            <dt className="font-bold text-ink">Location</dt>
            <dd>
              {[opportunity.division, opportunity.district, opportunity.upazila].filter(Boolean).join(", ") ||
                "Not recorded"}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-bold text-ink">Summary</dt>
            <dd>{opportunity.summary}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-bold text-ink">Description</dt>
            <dd className="whitespace-pre-line">{opportunity.description}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-bold text-ink">Inclusion evidence summary</dt>
            <dd className="whitespace-pre-line">
              {opportunity.disabilityEligibilitySummary ??
                (opportunity.inclusionClassification === "GENERAL_UNVERIFIED"
                  ? "Not applicable while the classification is general/unverified."
                  : "Not recorded")}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-bold text-ink">Other eligibility notes</dt>
            <dd className="whitespace-pre-line">{opportunity.eligibilitySummary ?? "Not recorded"}</dd>
          </div>
          <div>
            <dt className="font-bold text-ink">Education requirement</dt>
            <dd>{opportunity.educationRequirement ?? "Not recorded"}</dd>
          </div>
          <div>
            <dt className="font-bold text-ink">Age range</dt>
            <dd>
              {opportunity.minimumAge !== null || opportunity.maximumAge !== null
                ? `${opportunity.minimumAge ?? "—"} to ${opportunity.maximumAge ?? "—"}`
                : "Not recorded"}
            </dd>
          </div>
          <div>
            <dt className="font-bold text-ink">Employment type</dt>
            <dd>{opportunity.employmentType ?? "Not recorded"}</dd>
          </div>
          <div>
            <dt className="font-bold text-ink">Application URL</dt>
            <dd>
              {opportunity.applicationUrl ? (
                <a href={opportunity.applicationUrl} rel="nofollow noopener noreferrer" target="_blank" className="break-all underline">
                  {opportunity.applicationUrl}
                </a>
              ) : (
                "Not recorded"
              )}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-bold text-ink">Compensation summary</dt>
            <dd className="whitespace-pre-line">{opportunity.compensationSummary ?? "Not recorded"}</dd>
          </div>
        </dl>
      </Card>

      <Card title="Status workflow" headingLevel="h3">
        <p className="mb-4 text-sm text-muted">
          Current status: <strong>{opportunity.status.replace(/_/g, " ").toLowerCase()}</strong>. Invalid
          transitions are rejected by the server and never change the record.
        </p>
        <StatusTransitionControls
          recordId={opportunity.id}
          currentStatus={opportunity.status}
          updatedAt={opportunity.updatedAt}
          transitions={buildTransitionOptions(opportunity.status)}
          action={changeOpportunityStatusAction}
        />
      </Card>

      <Card title="Source references" headingLevel="h3">
        {policy.mayAdd ? (
          <div className="mb-6">
            <h4 className="mb-2 font-bold text-ink">Add a source reference</h4>
            <AddSourceForm recordId={opportunity.id} action={addOpportunitySourceAction} />
          </div>
        ) : (
          <p className="mb-4 text-sm text-warning">Evidence is frozen while the record is archived.</p>
        )}

        {policy.mayRemoveOrEdit ? (
          <p className="mb-4 text-sm text-muted">
            This record has never been published, so its draft source references can still be removed.
          </p>
        ) : (
          <p className="mb-4 text-sm text-muted">
            Source evidence that supported publication is preserved: existing references on this record cannot be
            removed or edited. New sources may be appended.
          </p>
        )}

        {opportunity.sources.length === 0 ? (
          <p className="text-muted">No source references yet. Publication requires at least one.</p>
        ) : (
          <ul className="space-y-3">
            {opportunity.sources.map((source) => (
              <li key={source.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border p-4">
                <div className="min-w-0">
                  <p className="font-semibold text-ink">{source.title}</p>
                  <a href={source.url} rel="nofollow noopener noreferrer" target="_blank" className="block break-all text-sm underline">
                    {source.url}
                  </a>
                  <p className="mt-1 text-sm text-muted">
                    Accessed {formatDate(source.accessedAt)}
                    {source.sourceDate ? ` · Source dated ${formatDate(source.sourceDate)}` : ""}
                  </p>
                </div>
                {policy.mayRemoveOrEdit ? (
                  <RemoveSourceButton
                    recordId={opportunity.id}
                    sourceId={source.id}
                    sourceTitle={source.title}
                    action={removeOpportunitySourceAction}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Verification history" headingLevel="h3">
        {opportunity.status !== "ARCHIVED" ? (
          <div className="mb-6">
            <h4 className="mb-2 font-bold text-ink">Record a new review</h4>
            <AddVerificationForm recordId={opportunity.id} action={addOpportunityVerificationAction} />
          </div>
        ) : (
          <p className="mb-4 text-sm text-warning">
            Verification records cannot be added while the record is archived.
          </p>
        )}

        {opportunity.verificationRecords.length === 0 ? (
          <p className="text-muted">No verification records yet. Publication requires one successful verification.</p>
        ) : (
          <ol className="space-y-3">
            {opportunity.verificationRecords.map((record) => (
              <li key={record.id} className="rounded-xl border border-border p-4">
                <p className="font-semibold text-ink">Outcome: {record.status.replace(/_/g, " ").toLowerCase()}</p>
                <p className="text-sm text-muted">
                  Verified {formatDate(record.verifiedAt)} · Next review {formatDate(record.nextReviewAt)}
                  {record.verifiedByDisplayName ? ` · Reviewer: ${record.verifiedByDisplayName}` : ""}
                </p>
                {record.internalNotes ? (
                  <p className="mt-2 rounded-lg bg-warning-soft p-3 text-sm text-warning">
                    Internal notes (never published): {record.internalNotes}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </Card>

      <Card title="Recent audit trail" headingLevel="h3">
        {opportunity.auditEntries.length === 0 ? (
          <p className="text-muted">No audit entries recorded yet.</p>
        ) : (
          <ol className="space-y-2">
            {opportunity.auditEntries.map((entry) => (
              <li key={entry.id} className="border-b border-border pb-2 text-sm last:border-b-0 last:pb-0">
                <span className="font-mono text-xs font-bold uppercase text-primary-strong">{entry.action}</span>{" "}
                <span className="text-ink">{entry.summary}</span>{" "}
                <span className="text-muted">
                  — {new Date(entry.createdAt).toISOString().replace("T", " ").slice(0, 16)}
                  {entry.actorDisplayName ? ` by ${entry.actorDisplayName}` : ""}
                </span>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
