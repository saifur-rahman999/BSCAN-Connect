"use client";

import { useActionState } from "react";

import type { FormState } from "@/components/ui/form-elements";
import { ErrorSummary, FormInput, FormTextarea } from "@/components/ui/form-elements";
import { SubmitButton } from "@/components/ui/submit-button";

export function AddSourceForm({
  recordId,
  action,
}: {
  recordId: string;
  action: (state: FormState, formData: FormData) => Promise<FormState>;
}) {
  const [state, formAction] = useActionState(action, {});

  return (
    <form action={formAction} className="space-y-4 rounded-xl border border-border p-4" noValidate>
      <ErrorSummary errors={state.errors} message={state.message} />
      <input type="hidden" name="id" value={recordId} />

      <FormInput
        id={`source-url-${recordId}`}
        name="url"
        label="Source URL"
        required
        type="url"
        description="An absolute http: or https: web address without embedded credentials."
        defaultValue={state.values?.url ?? ""}
        error={state.errors?.url}
      />
      <FormInput
        id={`source-title-${recordId}`}
        name="title"
        label="Source title"
        required
        description="The human-readable title of the page or document being cited."
        defaultValue={state.values?.title ?? ""}
        error={state.errors?.title}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormInput
          id={`source-accessed-${recordId}`}
          name="accessedAt"
          label="Access date"
          required
          type="date"
          description="The day you read the source (Bangladesh time)."
          defaultValue={state.values?.accessedAt ?? ""}
          error={state.errors?.accessedAt}
        />
        <FormInput
          id={`source-published-${recordId}`}
          name="sourceDate"
          label="Source publication date (optional)"
          type="date"
          defaultValue={state.values?.sourceDate ?? ""}
          error={state.errors?.sourceDate}
        />
      </div>

      <SubmitButton pendingText="Adding source...">Add source reference</SubmitButton>
    </form>
  );
}

export function AddVerificationForm({
  recordId,
  action,
}: {
  recordId: string;
  action: (state: FormState, formData: FormData) => Promise<FormState>;
}) {
  const [state, formAction] = useActionState(action, {});

  return (
    <form action={formAction} className="space-y-4 rounded-xl border border-border p-4" noValidate>
      <ErrorSummary errors={state.errors} message={state.message} />
      <input type="hidden" name="id" value={recordId} />

      <p className="text-sm text-muted">
        Each review creates a new verification record. Older records are never
        edited or deleted. The verifier is recorded as the signed-in
        administrator.
      </p>

      <fieldset className="space-y-1" aria-describedby={state.errors?.status ? `verification-status-error-${recordId}` : undefined}>
        <legend className="block text-sm font-medium text-ink">Outcome</legend>
        <div className="mt-2 flex flex-col gap-2">
          {[
            { value: "VERIFIED", label: "Verified — the record was checked against its sources" },
            { value: "PENDING", label: "Pending — verification is still in progress" },
            { value: "REJECTED", label: "Rejected — the record failed verification" },
          ].map((option) => (
            <label key={option.value} className="flex min-h-11 items-center gap-3 text-sm text-ink">
              <input
                type="radio"
                name="status"
                value={option.value}
                defaultChecked={option.value === "VERIFIED"}
                className="h-5 w-5 rounded border-border focus:ring-2 focus:ring-primary"
              />
              {option.label}
            </label>
          ))}
        </div>
        {state.errors?.status ? (
          <p id={`verification-status-error-${recordId}`} className="text-sm font-medium text-error">
            {state.errors.status[0]}
          </p>
        ) : null}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormInput
          id={`verification-date-${recordId}`}
          name="verifiedAt"
          label="Verification date"
          required
          type="date"
          description="The day the check happened (Bangladesh time). Cannot be in the future."
          defaultValue={state.values?.verifiedAt ?? ""}
          error={state.errors?.verifiedAt}
        />
        <FormInput
          id={`verification-next-review-${recordId}`}
          name="nextReviewAt"
          label="Next review date"
          required
          type="date"
          description="Required for a verified outcome; must be later than the verification date and still in the future."
          defaultValue={state.values?.nextReviewAt ?? ""}
          error={state.errors?.nextReviewAt}
        />
      </div>

      <FormTextarea
        id={`verification-notes-${recordId}`}
        name="internalNotes"
        label="Internal notes (optional)"
        description="Visible to authorized B-SCAN staff only. Never published, never copied into audit records."
        defaultValue={state.values?.internalNotes ?? ""}
        error={state.errors?.internalNotes}
      />

      <SubmitButton pendingText="Recording review...">Record verification review</SubmitButton>
    </form>
  );
}

export function RemoveSourceButton({
  recordId,
  sourceId,
  sourceTitle,
  action,
}: {
  recordId: string;
  sourceId: string;
  sourceTitle: string;
  action: (formData: FormData) => Promise<void>;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={recordId} />
      <input type="hidden" name="sourceId" value={sourceId} />
      <button
        type="submit"
        className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-danger px-4 py-2 text-sm font-semibold text-danger hover:bg-error/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
      >
        Remove source “{sourceTitle.length > 40 ? `${sourceTitle.slice(0, 40)}…` : sourceTitle}”
      </button>
    </form>
  );
}
