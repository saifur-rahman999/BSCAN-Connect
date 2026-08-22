"use client";

import type { PersonalInfoDTO } from "@/lib/profile/profile-projections";

import { useActionState } from "react";
import { submitPersonalInfo } from "./actions";
import { FormInput, FormSelect, ErrorSummary } from "@/components/ui/form-elements";
import { SubmitButton } from "@/components/ui/submit-button";

export function PersonalInfoForm({ defaultValues }: { defaultValues: PersonalInfoDTO }) {
  const [state, action] = useActionState(submitPersonalInfo, {});
  
  return (
    <form action={action} className="mt-8 space-y-6" noValidate>
      <ErrorSummary errors={state.errors} message={state.message} />
      
      <input type="hidden" name="updatedAt" value={defaultValues.updatedAt} />
      
      <FormInput
        id="displayName"
        name="displayName"
        label="Display name"
        defaultValue={defaultValues.displayName ?? ""}
        error={state.errors?.displayName}
        required
      />
      
      <FormInput
        id="phone"
        name="phone"
        label="Phone number (optional)"
        type="tel"
        description="A contact number for SMS notifications or offline communication if necessary."
        defaultValue={defaultValues.phone ?? ""}
        error={state.errors?.phone}
      />
      
      <FormSelect
        id="preferredLanguage"
        name="preferredLanguage"
        label="Preferred language"
        defaultValue={defaultValues.preferredLanguage ?? ""}
        options={[
          { value: "en", label: "English" },
          { value: "bn", label: "Bangla" }
        ]}
        error={state.errors?.preferredLanguage}
        required
      />
      
      <FormSelect
        id="preferredContactMethod"
        name="preferredContactMethod"
        label="Preferred contact method (optional)"
        defaultValue={defaultValues.preferredContactMethod ?? ""}
        options={[
          { value: "EMAIL", label: "Email" },
          { value: "PHONE", label: "Phone/SMS" }
        ]}
        placeholder="Select a contact method"
        error={state.errors?.preferredContactMethod}
      />
      
      <div className="flex gap-4 pt-4 border-t border-border">
        <SubmitButton>Save changes</SubmitButton>
        <a href="/profile" className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-border bg-white px-6 py-2 text-sm font-semibold text-ink shadow-sm hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          Cancel
        </a>
      </div>
    </form>
  );
}


