"use client";

import type { SupportNeedsDTO } from "@/lib/profile/profile-projections";

import { useActionState } from "react";
import { submitSupportNeeds } from "./actions";
import { FormInput, ErrorSummary, FormSelect } from "@/components/ui/form-elements";
import { SubmitButton } from "@/components/ui/submit-button";

export function SupportNeedsForm({ defaultValues }: { defaultValues: SupportNeedsDTO }) {
  const [state, action] = useActionState(submitSupportNeeds, {});
  
  return (
    <form action={action} className="mt-8 space-y-8" noValidate>
      <ErrorSummary errors={state.errors} message={state.message} />
      
      <input type="hidden" name="updatedAt" value={defaultValues.updatedAt} />
      
      <fieldset className="space-y-6">
        <legend className="text-lg font-semibold text-ink">Support Needs</legend>
        <p className="text-sm text-muted">Add up to 5 support needs or services you are looking for.</p>
        
        {Array.from({ length: 5 }).map((_, i) => {
          const need = defaultValues.needs[i] || {};
          return (
            <div key={i} className="rounded-md border border-border p-4 space-y-4">
              <h3 className="font-semibold text-ink text-sm">Need {i + 1}</h3>
              <FormSelect
                id={`need_${i}_category`}
                name={`need_${i}_category`}
                label="Category"
                defaultValue={need.category || ""}
                options={[
                  { value: "MOBILITY_AID", label: "Mobility Aid (Wheelchair, crutches, etc.)" },
                  { value: "HEARING_AID", label: "Hearing Aid" },
                  { value: "VISUAL_AID", label: "Visual Aid" },
                  { value: "MEDICAL_TREATMENT", label: "Medical Treatment" },
                  { value: "THERAPY", label: "Therapy / Rehabilitation" },
                  { value: "FINANCIAL", label: "Financial Assistance" },
                  { value: "EDUCATION", label: "Education / Training" },
                  { value: "EMPLOYMENT", label: "Employment Placement" },
                  { value: "OTHER", label: "Other" }
                ]}
                placeholder="Select a category"
              />
              <FormInput
                id={`need_${i}_detail`}
                name={`need_${i}_detail`}
                label="Details (optional)"
                defaultValue={need.detail || ""}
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


