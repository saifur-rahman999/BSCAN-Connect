"use client";

import type { OpportunitiesDTO } from "@/lib/profile/profile-projections";

import { useActionState } from "react";
import { submitOpportunities } from "./actions";
import { FormInput, ErrorSummary, FormSelect, FormCheckbox } from "@/components/ui/form-elements";
import { SubmitButton } from "@/components/ui/submit-button";

export function OpportunitiesForm({ defaultValues }: { defaultValues: OpportunitiesDTO }) {
  const [state, action] = useActionState(submitOpportunities, {});
  
  const selectedTypes = defaultValues.opportunityTypes;

  return (
    <form action={action} className="mt-8 space-y-8" noValidate>
      <ErrorSummary errors={state.errors} message={state.message} />
      
      <input type="hidden" name="updatedAt" value={defaultValues.updatedAt} />
      
      <fieldset className="space-y-4">
        <legend className="text-lg font-semibold text-ink">Opportunity Types</legend>
        <p className="text-sm text-muted">Select the types of opportunities you are interested in.</p>
        
        <FormCheckbox
          id="type_employment"
          name="opportunityTypes"
          value="EMPLOYMENT"
          label="Employment"
          defaultChecked={selectedTypes.includes("EMPLOYMENT")}
        />
        <FormCheckbox
          id="type_education"
          name="opportunityTypes"
          value="EDUCATION"
          label="Education"
          defaultChecked={selectedTypes.includes("EDUCATION")}
        />
        <FormCheckbox
          id="type_training"
          name="opportunityTypes"
          value="TRAINING"
          label="Training"
          defaultChecked={selectedTypes.includes("TRAINING")}
        />
        <FormCheckbox
          id="type_scholarship"
          name="opportunityTypes"
          value="SCHOLARSHIP"
          label="Scholarship"
          defaultChecked={selectedTypes.includes("SCHOLARSHIP")}
        />
        {state.errors?.opportunityTypes && (
          <p className="text-sm font-medium text-error">{state.errors.opportunityTypes[0]}</p>
        )}
      </fieldset>

      <fieldset className="space-y-6">
        <legend className="text-lg font-semibold text-ink">Availability & Preferences</legend>
        
        <FormSelect
          id="willingnessToRelocate"
          name="willingnessToRelocate"
          label="Willing to relocate?"
          defaultValue={defaultValues.willingnessToRelocate ?? "UNSPECIFIED"}
          options={[
            { value: "YES", label: "Yes" },
            { value: "NO", label: "No" },
            { value: "UNSPECIFIED", label: "Prefer not to say / Unspecified" },
          ]}
          error={state.errors?.willingnessToRelocate}
        />

        <FormInput
          id="generalAvailability"
          name="generalAvailability"
          label="General Availability (optional)"
          description="E.g., Full-time, Part-time, Weekends only"
          defaultValue={defaultValues.generalAvailability || ""}
          error={state.errors?.generalAvailability}
        />
      </fieldset>
      
      <div className="flex gap-4 pt-4 border-t border-border">
        <SubmitButton>Save changes</SubmitButton>
        <a href="/profile" className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-border bg-white px-6 py-2 text-sm font-semibold text-ink shadow-sm hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          Cancel
        </a>
      </div>
    </form>
  );
}


