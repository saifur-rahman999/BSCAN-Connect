"use client";

import type { LocationInfoDTO } from "@/lib/profile/profile-projections";

import { useActionState } from "react";
import { submitLocationInfo } from "./actions";
import { FormInput, FormSelect, ErrorSummary } from "@/components/ui/form-elements";
import { SubmitButton } from "@/components/ui/submit-button";

export function LocationInfoForm({ defaultValues }: { defaultValues: LocationInfoDTO }) {
  const [state, action] = useActionState(submitLocationInfo, {});
  
  return (
    <form action={action} className="mt-8 space-y-8" noValidate>
      <ErrorSummary errors={state.errors} message={state.message} />
      
      <input type="hidden" name="updatedAt" value={defaultValues.updatedAt} />
      
      <fieldset className="space-y-6">
        <legend className="text-lg font-semibold text-ink">Primary Access Location</legend>
        <p className="text-sm text-muted">Provide the location where you currently live or primarily access services.</p>
        <FormInput
          id="division"
          name="division"
          label="Division (optional)"
          defaultValue={defaultValues.division ?? ""}
          error={state.errors?.division}
        />
        <FormInput
          id="district"
          name="district"
          label="District (optional)"
          defaultValue={defaultValues.district ?? ""}
          error={state.errors?.district}
        />
        <FormInput
          id="upazila"
          name="upazila"
          label="Upazila / Area (optional)"
          defaultValue={defaultValues.upazila ?? ""}
          error={state.errors?.upazila}
        />
        <FormSelect
          id="preferredDeliveryMode"
          name="preferredDeliveryMode"
          label="Delivery mode preference (optional)"
          defaultValue={defaultValues.preferredDeliveryMode ?? ""}
          options={[
            { value: "IN_PERSON", label: "In-person" },
            { value: "REMOTE", label: "Remote / Online" },
            { value: "HYBRID", label: "Hybrid" },
            { value: "NOT_SPECIFIED", label: "No preference" }
          ]}
          placeholder="Select preference"
          error={state.errors?.preferredDeliveryMode}
        />
      </fieldset>

      <fieldset className="space-y-6">
        <legend className="text-lg font-semibold text-ink">Additional Preferred Locations (optional)</legend>
        <p className="text-sm text-muted">Add up to 3 other locations where you would like to find opportunities or services.</p>
        
        {Array.from({ length: 3 }).map((_, i) => {
          const pref = defaultValues.preferredLocations[i] || {};
          return (
            <div key={i} className="rounded-md border border-border p-4 space-y-4">
              <h3 className="font-semibold text-ink text-sm">Location {i + 1}</h3>
              <FormSelect
                id={`pref_${i}_purpose`}
                name={`pref_${i}_purpose`}
                label="Purpose"
                defaultValue={pref.purpose || "BOTH"}
                options={[
                  { value: "SERVICE", label: "Services" },
                  { value: "OPPORTUNITY", label: "Opportunities" },
                  { value: "BOTH", label: "Both Services & Opportunities" }
                ]}
              />
              <FormInput
                id={`pref_${i}_division`}
                name={`pref_${i}_division`}
                label="Division"
                defaultValue={pref.division || ""}
              />
              <FormInput
                id={`pref_${i}_district`}
                name={`pref_${i}_district`}
                label="District"
                defaultValue={pref.district || ""}
              />
              <FormInput
                id={`pref_${i}_upazila`}
                name={`pref_${i}_upazila`}
                label="Upazila / Area"
                defaultValue={pref.upazila || ""}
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


