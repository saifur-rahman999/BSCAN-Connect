"use client";

import { useActionState } from "react";

import type { FormState } from "@/components/ui/form-elements";
import { ErrorSummary, FormCheckbox } from "@/components/ui/form-elements";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ContentStatus } from "@/generated/prisma/client";

export type TransitionOption = {
  target: ContentStatus;
  buttonLabel: string;
  explanation: string;
};

const archiveExplanation =
  "Archived records stay visible to administrators for history but are not treated as published. There is no deletion.";

export function StatusTransitionControls({
  recordId,
  currentStatus,
  updatedAt,
  transitions,
  action,
}: {
  recordId: string;
  currentStatus: ContentStatus;
  updatedAt: string;
  transitions: TransitionOption[];
  action: (state: FormState, formData: FormData) => Promise<FormState>;
}) {
  const [state, formAction] = useActionState(action, {});

  if (transitions.length === 0) {
    return (
      <p className="text-sm text-muted">
        No status changes are available from {currentStatus.replace(/_/g, " ").toLowerCase()}.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <ErrorSummary errors={state.errors} message={state.message} />

      {transitions.map((transition) => (
        <form
          key={transition.target}
          action={formAction}
          className="space-y-3 rounded-xl border border-border p-4"
        >
          <input type="hidden" name="id" value={recordId} />
          <input type="hidden" name="updatedAt" value={updatedAt} />
          <input type="hidden" name="targetStatus" value={transition.target} />

          <p className="text-sm text-muted">{transition.explanation}</p>

          {transition.target === "ARCHIVED" ? (
            <>
              <p className="text-sm font-medium text-warning">{archiveExplanation}</p>
              <FormCheckbox
                id={`confirm-archive-${recordId}`}
                name="confirmArchive"
                label="I understand this record will be archived and will no longer be treated as published."
                error={state.status === "error" && state.message?.includes("Archiving must be confirmed")
                  ? [state.message]
                  : undefined}
              />
            </>
          ) : null}

          <SubmitButton pendingText="Working...">
            {transition.buttonLabel}
          </SubmitButton>
        </form>
      ))}
    </div>
  );
}
