"use client";

import type { PrivacyDTO } from "@/lib/profile/profile-projections";

import { useActionState } from "react";
import { submitPrivacy } from "./actions";
import { ErrorSummary, FormCheckbox } from "@/components/ui/form-elements";
import { SubmitButton } from "@/components/ui/submit-button";

export function PrivacyForm({ defaultValues }: { defaultValues: PrivacyDTO }) {
  const [state, action] = useActionState(submitPrivacy, {});
  
  return (
    <form action={action} className="mt-8 space-y-8" noValidate>
      <ErrorSummary errors={state.errors} message={state.message} />
      
      <input type="hidden" name="updatedAt" value={defaultValues.updatedAt} />
      
      <fieldset className="space-y-4">
        <legend className="text-lg font-semibold text-ink">Matching Consent</legend>
        <p className="text-sm text-muted">
          In order to receive referrals for employment, education, or services, you must explicitly consent 
          to have your profile data matched. This consent is versioned and revocable at any time.
        </p>
        
        <FormCheckbox
          id="consentToMatching"
          name="consentToMatching"
          value="true"
          label="I consent to have my profile data matched with opportunities and services."
          defaultChecked={defaultValues.consentToMatching === true}
        />
      </fieldset>

      <div className="rounded-md bg-gray-50 p-4 border border-gray-200">
        <h4 className="text-sm font-semibold text-gray-900">Consent History</h4>
        <dl className="mt-2 text-sm text-gray-600">
          <div className="flex justify-between py-1 border-b border-gray-100">
            <dt>Current Status:</dt>
            <dd className="font-medium text-gray-900">{defaultValues.consentToMatching ? "Granted" : "Revoked / Not Granted"}</dd>
          </div>
          <div className="flex justify-between py-1 border-b border-gray-100">
            <dt>Granted on:</dt>
            <dd>{defaultValues.consentRecordedAt ? new Date(defaultValues.consentRecordedAt).toLocaleString() : "-"}</dd>
          </div>
          <div className="flex justify-between py-1 border-b border-gray-100">
            <dt>Revoked on:</dt>
            <dd>{defaultValues.consentRevokedAt ? new Date(defaultValues.consentRevokedAt).toLocaleString() : "-"}</dd>
          </div>
          <div className="flex justify-between py-1">
            <dt>Version:</dt>
            <dd>{defaultValues.consentVersion || "-"}</dd>
          </div>
        </dl>
      </div>
      
      <div className="flex gap-4 pt-4 border-t border-border">
        <SubmitButton>Save changes</SubmitButton>
        <a href="/profile" className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-border bg-white px-6 py-2 text-sm font-semibold text-ink shadow-sm hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          Cancel
        </a>
      </div>
    </form>
  );
}


