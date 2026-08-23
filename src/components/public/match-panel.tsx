import Link from "next/link";

import { enMessages } from "@/i18n/messages/en";
import type { MatchPanelDTO } from "@/lib/matching/match-service";

const messages = enMessages.matching;

/**
 * Server-rendered personalized match panel. Receives ONLY the allowlisted
 * MatchExplanation DTO — never raw profile data, which never reaches a
 * Client Component or the DOM beyond these generic explanations.
 */
export function MatchPanel({ panel }: { panel: MatchPanelDTO }) {
  if (!panel) {
    return null;
  }

  if (panel.kind === "consent-required") {
    return (
      <section
        aria-labelledby="match-panel-heading"
        className="rounded-2xl border border-border bg-page p-6"
      >
        <h2 id="match-panel-heading" className="text-xl font-bold text-ink">
          {messages.panelHeading}
        </h2>
        <p className="mt-3 text-muted">{messages.consentPrompt}</p>
        <Link
          href="/profile/edit/privacy"
          className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-primary bg-primary-soft px-4 py-2 text-sm font-bold text-primary-strong hover:bg-primary hover:text-white"
        >
          {messages.consentCta}
        </Link>
      </section>
    );
  }

  if (panel.kind === "excluded") {
    return (
      <section
        aria-labelledby="match-panel-heading"
        className="rounded-2xl border border-border bg-page p-6"
      >
        <h2 id="match-panel-heading" className="text-xl font-bold text-ink">
          {messages.panelHeading}
        </h2>
        <p className="mt-3">
          <span className="inline-flex min-h-7 w-fit items-center rounded-full border border-border bg-surface px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] text-muted">
            Not a potential match
          </span>
        </p>
        {panel.reasons.length > 0 ? (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink">
            {panel.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        ) : null}
        <p className="mt-4 border-l-4 border-primary bg-surface px-4 py-3 text-sm text-ink">
          {messages.disclaimer}
        </p>
      </section>
    );
  }

  const explanation = panel.explanation;
  const isPotentialMatch = explanation.label === messages.potentialMatchLabel;

  return (
    <section
      aria-labelledby="match-panel-heading"
      className="rounded-2xl border border-primary/25 bg-primary-soft/50 p-6"
    >
      <h2 id="match-panel-heading" className="text-xl font-bold text-ink">
        {messages.panelHeading}
      </h2>
      <p className="mt-3">
        <span className="inline-flex min-h-7 w-fit items-center rounded-full border border-primary/40 bg-surface px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] text-primary-strong">
          {explanation.label}
        </span>
      </p>

      <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm">
        <div className="flex gap-2">
          <dt className="font-bold text-ink">{messages.scoreLabel}</dt>
          <dd className="text-muted">{explanation.score} of 100</dd>
        </div>
        <div className="flex gap-2">
          <dt className="font-bold text-ink">{messages.confidenceLabel}</dt>
          <dd className="text-muted">{explanation.confidence} of 100</dd>
        </div>
      </dl>

      {explanation.reasons.length > 0 ? (
        <div className="mt-5">
          <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-primary-strong">
            {messages.reasonsHeading}
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink">
            {explanation.reasons.map((reason) => (
              <li key={`${reason.criterion}-${reason.explanation}`}>{reason.explanation}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {explanation.missingInformation.length > 0 ? (
        <div className="mt-5">
          <h3 className="text-sm font-bold uppercase tracking-[0.1em] text-warning">
            {messages.missingInformationHeading}
          </h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink">
            {explanation.missingInformation.map((entry) => (
              <li key={entry}>{entry}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="mt-5 border-l-4 border-primary bg-surface px-4 py-3 text-sm text-ink">
        {isPotentialMatch
          ? explanation.disclaimer
          : `${explanation.disclaimer} ${messages.disclaimer}`}
      </p>
    </section>
  );
}
