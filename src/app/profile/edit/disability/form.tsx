"use client";

import type { DisabilityInfoDTO } from "@/lib/profile/profile-projections";

import { useActionState } from "react";
import { submitDisabilityInfo } from "./actions";
import { FormInput, ErrorSummary, FormSelect } from "@/components/ui/form-elements";
import { SubmitButton } from "@/components/ui/submit-button";

export function DisabilityForm({ defaultValues }: { defaultValues: DisabilityInfoDTO }) {
  const [state, action] = useActionState(submitDisabilityInfo, {});
  
  return (
    <form action={action} className="mt-8 space-y-8" noValidate>
      <ErrorSummary errors={state.errors} message={state.message} />
      
      <input type="hidden" name="updatedAt" value={defaultValues.updatedAt} />
      
      <fieldset className="space-y-6">
        <legend className="text-lg font-semibold text-ink">Disability Information</legend>
        <p className="text-sm text-muted">Disclosure is entirely voluntary. You can add up to 3 categories.</p>
        
        {Array.from({ length: 3 }).map((_, i) => {
          const disability = defaultValues.disabilities[i] || {};
          return (
            <div key={i} className="rounded-md border border-border p-4 space-y-4">
              <h3 className="font-semibold text-ink text-sm">Disability {i + 1}</h3>
              <FormSelect
                id={`disability_${i}_category`}
                name={`disability_${i}_category`}
                label="Category"
                defaultValue={disability.category || ""}
                options={[
                  { value: "PHYSICAL", label: "Physical Disability" },
                  { value: "VISUAL", label: "Visual Impairment" },
                  { value: "HEARING", label: "Hearing Impairment" },
                  { value: "SPEECH", label: "Speech Impairment" },
                  { value: "COGNITIVE", label: "Cognitive or Intellectual" },
                  { value: "NEURODIVERGENT", label: "Neurodivergent (e.g., Autism, ADHD)" },
                  { value: "PSYCHOSOCIAL", label: "Psychosocial / Mental Health" },
                  { value: "MULTIPLE", label: "Multiple Disabilities" },
                  { value: "OTHER", label: "Other" }
                ]}
                placeholder="Select a category"
              />
              <FormInput
                id={`disability_${i}_selfDescription`}
                name={`disability_${i}_selfDescription`}
                label="Self-description (optional)"
                description="Use your own words if you would like to be more specific."
                defaultValue={disability.selfDescription || ""}
              />
            </div>
          );
        })}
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


