import { enMessages } from "@/i18n/messages/en";
import type {
  PublicSourceSummaryDTO,
  PublicVerificationSummaryDTO,
} from "@/lib/public/public-projections";

const messages = enMessages.publicDiscovery;

function formatUtcDate(iso: string): string {
  return iso.slice(0, 10);
}

/**
 * Public evidence section: source links (validated http/https at write time)
 * and a verification summary that never includes verifier identity or
 * internal notes.
 */
export function EvidenceSection({
  sources,
  verification,
}: {
  sources: readonly PublicSourceSummaryDTO[];
  verification: PublicVerificationSummaryDTO | null;
}) {
  return (
    <section aria-labelledby="evidence-heading" className="mt-8 rounded-2xl border border-border bg-surface p-6">
      <h2 id="evidence-heading" className="text-xl font-bold text-ink">
        {messages.evidenceHeading}
      </h2>
      {verification ? (
        <p className="mt-3 text-sm text-ink">
          <span className="font-bold text-primary-strong">{messages.verificationVerified}</span>{" "}
          — {messages.verificationNextReview}{" "}
          <time dateTime={formatUtcDate(verification.nextReviewAt)}>
            {formatUtcDate(verification.nextReviewAt)}
          </time>
        </p>
      ) : null}
      {sources.length === 0 ? (
        <p className="mt-2 text-sm text-muted">{messages.sourcesEmpty}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {sources.map((source) => (
            <li key={`${source.url}-${source.title}`} className="text-sm">
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all font-semibold text-primary-strong underline decoration-2 underline-offset-2 hover:text-primary"
              >
                {source.title}
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
              <span className="block text-muted">
                Source accessed on{" "}
                <time dateTime={formatUtcDate(source.accessedAt)}>
                  {formatUtcDate(source.accessedAt)}
                </time>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
