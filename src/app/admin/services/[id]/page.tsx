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
  addServiceSourceAction,
  addServiceVerificationAction,
  changeServiceStatusAction,
  removeServiceSourceAction,
} from "../actions";
import { getServiceDetail, sourceMutationPolicy } from "@/lib/admin/service-service";

export const metadata = { title: "Service details" };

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

export default async function ServiceDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  const { id } = await params;
  const { notice } = await searchParams;
  const service = await getServiceDetail(id);
  const policy = sourceMutationPolicy({
    status: service.status,
    publishedAt: service.publishedAt ? new Date(service.publishedAt) : null,
  });

  return (
    <div className="space-y-8">
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap gap-2 text-sm text-muted">
          <li>
            <Link href="/admin/services" className="underline hover:text-primary-strong">Services</Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>{service.title}</li>
        </ol>
      </nav>

      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-3xl font-bold tracking-tight text-ink">{service.title}</h2>
          <ContentStatusBadge status={service.status} />
        </div>
        <p className="text-sm text-muted">
          Slug (permanent): <code className="rounded bg-page px-1.5 py-0.5">{service.slug}</code> · Belongs to{" "}
          <Link href={`/admin/organizations/${service.organizationId}`} className="font-semibold underline">
            {service.organizationName}
          </Link>{" "}
          · Created {formatDate(service.createdAt)} · Updated {formatDate(service.updatedAt)}
          {service.publishedAt ? ` · First published ${formatDate(service.publishedAt)}` : ""}
        </p>
      </header>

      <NoticeBanner notice={notice} />

      <div className="flex flex-wrap gap-4">
        <Link
          href={`/admin/services/${service.id}/edit`}
          className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Edit service
        </Link>
      </div>

      <Card title="Service details" headingLevel="h3">
        <dl className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          <div>
            <dt className="font-bold text-ink">Summary</dt>
            <dd>{service.summary}</dd>
          </div>
          <div>
            <dt className="font-bold text-ink">Category</dt>
            <dd>{service.category}</dd>
          </div>
          <div>
            <dt className="font-bold text-ink">Delivery method</dt>
            <dd>{deliveryLabels[service.deliveryMode] ?? service.deliveryMode}</dd>
          </div>
          <div>
            <dt className="font-bold text-ink">Location</dt>
            <dd>{[service.division, service.district, service.upazila].filter(Boolean).join(", ") || "Not recorded"}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-bold text-ink">Description</dt>
            <dd className="whitespace-pre-line">{service.description}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-bold text-ink">Eligibility information</dt>
            <dd className="whitespace-pre-line">{service.eligibilitySummary ?? "Not recorded"}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-bold text-ink">Accessibility information</dt>
            <dd className="whitespace-pre-line">{service.accessibilitySummary ?? "Not recorded"}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="font-bold text-ink">Contact instructions</dt>
            <dd className="whitespace-pre-line">{service.contactInstructions ?? "Not recorded"}</dd>
          </div>
        </dl>
      </Card>

      <Card title="Status workflow" headingLevel="h3">
        <p className="mb-4 text-sm text-muted">
          Current status: <strong>{service.status.replace(/_/g, " ").toLowerCase()}</strong>. Invalid
          transitions are rejected by the server and never change the record.
        </p>
        <StatusTransitionControls
          recordId={service.id}
          currentStatus={service.status}
          updatedAt={service.updatedAt}
          transitions={buildTransitionOptions(service.status)}
          action={changeServiceStatusAction}
        />
      </Card>

      <Card title="Source references" headingLevel="h3">
        {policy.mayAdd ? (
          <div className="mb-6">
            <h4 className="mb-2 font-bold text-ink">Add a source reference</h4>
            <AddSourceForm recordId={service.id} action={addServiceSourceAction} />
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

        {service.sources.length === 0 ? (
          <p className="text-muted">No source references yet. Publication requires at least one.</p>
        ) : (
          <ul className="space-y-3">
            {service.sources.map((source) => (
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
                    recordId={service.id}
                    sourceId={source.id}
                    sourceTitle={source.title}
                    action={removeServiceSourceAction}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Verification history" headingLevel="h3">
        {service.status !== "ARCHIVED" ? (
          <div className="mb-6">
            <h4 className="mb-2 font-bold text-ink">Record a new review</h4>
            <AddVerificationForm recordId={service.id} action={addServiceVerificationAction} />
          </div>
        ) : (
          <p className="mb-4 text-sm text-warning">
            Verification records cannot be added while the record is archived.
          </p>
        )}

        {service.verificationRecords.length === 0 ? (
          <p className="text-muted">No verification records yet. Publication requires one successful verification.</p>
        ) : (
          <ol className="space-y-3">
            {service.verificationRecords.map((record) => (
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
        {service.auditEntries.length === 0 ? (
          <p className="text-muted">No audit entries recorded yet.</p>
        ) : (
          <ol className="space-y-2">
            {service.auditEntries.map((entry) => (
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
