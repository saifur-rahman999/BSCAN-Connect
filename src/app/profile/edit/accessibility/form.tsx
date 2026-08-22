"use client";

import type { AccessibilityDTO } from "@/lib/profile/profile-projections";

import { useActionState } from "react";
import { submitAccessibility } from "./actions";
import { FormInput, ErrorSummary, FormSelect, FormCheckbox } from "@/components/ui/form-elements";
import { SubmitButton } from "@/components/ui/submit-button";

export function AccessibilityForm({ defaultValues }: { defaultValues: AccessibilityDTO }) {
  const [state, action] = useActionState(submitAccessibility, {});
  
  return (
    <form action={action} className="mt-8 space-y-8" noValidate>
      <ErrorSummary errors={state.errors} message={state.message} />
      
      <input type="hidden" name="updatedAt" value={defaultValues.updatedAt} />
      
      <fieldset className="space-y-6">
        <legend className="text-lg font-semibold text-ink">Accessibility Preferences</legend>
        <p className="text-sm text-muted">Identify up to 5 accessibility features you require or prefer for effective participation.</p>
        
        {Array.from({ length: 5 }).map((_, i) => {
          const pref = defaultValues.preferences[i] || {};
          return (
            <div key={i} className="rounded-md border border-border p-4 space-y-4">
              <h3 className="font-semibold text-ink text-sm">Preference {i + 1}</h3>
              <FormSelect
                id={`pref_${i}_category`}
                name={`pref_${i}_category`}
                label="Category"
                defaultValue={pref.category || ""}
                options={[
                  { value: "WHEELCHAIR_ACCESS", label: "Wheelchair Accessibility" },
                  { value: "SIGN_LANGUAGE", label: "Sign Language Interpreter" },
                  { value: "BRAILLE", label: "Braille Materials" },
                  { value: "LARGE_PRINT", label: "Large Print" },
                  { value: "SCREEN_READER", label: "Screen Reader Compatibility" },
                  { value: "SENSORY_FRIENDLY", label: "Sensory Friendly Environment" },
                  { value: "OTHER", label: "Other" }
                ]}
                placeholder="Select an accessibility category"
              />
              <FormInput
                id={`pref_${i}_description`}
                name={`pref_${i}_description`}
                label="Description (optional)"
                defaultValue={pref.description || ""}
              />
              <FormCheckbox
                id={`pref_${i}_isRequired`}
                name={`pref_${i}_isRequired`}
                value="true"
                label="This is an absolute requirement for me to participate"
                defaultChecked={pref.isRequired === true}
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


