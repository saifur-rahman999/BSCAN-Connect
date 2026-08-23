"use client";

import Link from "next/link";

import { useActionState } from "react";

import type { FormState } from "@/components/ui/form-elements";
import { ErrorSummary, FormInput, FormSelect, FormTextarea } from "@/components/ui/form-elements";
import { SubmitButton } from "@/components/ui/submit-button";

import { createServiceAction, updateServiceAction } from "./actions";

export type ServiceFormDefaults = {
  organizationId: string;
  title: string;
  summary: string;
  description: string;
  category: string;
  deliveryMode: string;
  accessibilitySummary: string;
  eligibilitySummary: string;
  contactInstructions: string;
  division: string;
  district: string;
  upazila: string;
  updatedAt: string;
};

export type OrganizationOption = { id: string; name: string };

const emptyDefaults: ServiceFormDefaults = {
  organizationId: "",
  title: "",
  summary: "",
  description: "",
  category: "",
  deliveryMode: "NOT_SPECIFIED",
  accessibilitySummary: "",
  eligibilitySummary: "",
  contactInstructions: "",
  division: "",
  district: "",
  upazila: "",
  updatedAt: "",
};

const categoryOptions = [
  { value: "", label: "Select a category" },
  { value: "ASSISTIVE_DEVICES", label: "Assistive devices" },
  { value: "THERAPY_REHABILITATION", label: "Therapy and rehabilitation" },
  { value: "EDUCATION_SUPPORT", label: "Education support" },
  { value: "SKILLS_TRAINING", label: "Skills training" },
  { value: "EMPLOYMENT_SUPPORT", label: "Employment support" },
  { value: "HEALTH_CARE", label: "Health care" },
  { value: "ADVOCACY_AWARENESS", label: "Advocacy and awareness" },
  { value: "OTHER", label: "Other" },
];

const deliveryModeOptions = [
  { value: "NOT_SPECIFIED", label: "Not specified" },
  { value: "IN_PERSON", label: "In person" },
  { value: "REMOTE", label: "Remote / online" },
  { value: "HYBRID", label: "Hybrid" },
];

function value(state: FormState, key: string, fallback: string) {
  return state.values?.[key] ?? fallback;
}

export function ServiceForm({
  mode,
  recordId,
  organizations,
  defaults = emptyDefaults,
}: {
  mode: "create" | "edit";
  recordId?: string;
  organizations: OrganizationOption[];
  defaults?: ServiceFormDefaults;
}) {
  const [state, action] = useActionState(
    mode === "create" ? createServiceAction : updateServiceAction,
    {},
  );

  const organizationError = state.errors?.organizationId;

  return (
    <form action={action} className="mt-8 space-y-10" noValidate>
      <ErrorSummary errors={state.errors} message={state.message} />

      {mode === "edit" ? (
        <>
          <input type="hidden" name="id" value={recordId} />
          <input type="hidden" name="updatedAt" value={defaults.updatedAt} />
        </>
      ) : null}

      <fieldset className="space-y-6 rounded-2xl border border-border bg-surface p-6">
        <legend className="px-2 text-lg font-semibold text-ink">Basics</legend>

        <FormSelect
          id="organizationId"
          name="organizationId"
          label="Organization"
          required
          description="Every service belongs to an existing organization."
          placeholder="Select an organization"
          defaultValue={value(state, "organizationId", defaults.organizationId)}
          options={organizations.map((organization) => ({
            value: organization.id,
            label: organization.name,
          }))}
          error={organizationError}
        />

        <FormInput
          id="title"
          name="title"
          label="Service title"
          required
          maxLength={200}
          defaultValue={value(state, "title", defaults.title)}
          error={state.errors?.title}
        />
        <FormTextarea
          id="summary"
          name="summary"
          label="Short summary"
          required
          rows={2}
          description="One or two sentences shown in lists. Maximum 500 characters."
          defaultValue={value(state, "summary", defaults.summary)}
          error={state.errors?.summary}
        />
        <FormTextarea
          id="description"
          name="description"
          label="Full description"
          required
          description="What the service provides, who it is for, and how it works. Required for publication."
          defaultValue={value(state, "description", defaults.description)}
          error={state.errors?.description}
        />
      </fieldset>

      <fieldset className="space-y-6 rounded-2xl border border-border bg-surface p-6">
        <legend className="px-2 text-lg font-semibold text-ink">Category and delivery</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormSelect
            id="category"
            name="category"
            label="Category"
            required
            defaultValue={value(state, "category", defaults.category)}
            options={categoryOptions}
            error={state.errors?.category}
          />
          <FormSelect
            id="deliveryMode"
            name="deliveryMode"
            label="Delivery method"
            defaultValue={value(state, "deliveryMode", defaults.deliveryMode || "NOT_SPECIFIED")}
            options={deliveryModeOptions}
            error={state.errors?.deliveryMode}
          />
        </div>
      </fieldset>

      <fieldset className="space-y-6 rounded-2xl border border-border bg-surface p-6">
        <legend className="px-2 text-lg font-semibold text-ink">Eligibility and access</legend>
        <FormTextarea
          id="eligibilitySummary"
          name="eligibilitySummary"
          label="Eligibility information (optional)"
          description="Who can use this service, stated plainly. Record only what sources confirm; never infer. Maximum 2000 characters."
          defaultValue={value(state, "eligibilitySummary", defaults.eligibilitySummary)}
          error={state.errors?.eligibilitySummary}
        />
        <FormTextarea
          id="accessibilitySummary"
          name="accessibilitySummary"
          label="Accessibility information (optional)"
          description="Access features or barriers relevant to using the service. Maximum 1500 characters."
          defaultValue={value(state, "accessibilitySummary", defaults.accessibilitySummary)}
          error={state.errors?.accessibilitySummary}
        />
        <FormTextarea
          id="contactInstructions"
          name="contactInstructions"
          label="Contact instructions (optional)"
          description="How a person should approach the organization about this service. Maximum 1000 characters."
          defaultValue={value(state, "contactInstructions", defaults.contactInstructions)}
          error={state.errors?.contactInstructions}
        />
      </fieldset>

      <fieldset className="space-y-6 rounded-2xl border border-border bg-surface p-6">
        <legend className="px-2 text-lg font-semibold text-ink">Location</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          <FormInput
            id="division"
            name="division"
            label="Division (optional)"
            defaultValue={value(state, "division", defaults.division)}
            error={state.errors?.division}
          />
          <FormInput
            id="district"
            name="district"
            label="District (optional)"
            defaultValue={value(state, "district", defaults.district)}
            error={state.errors?.district}
          />
          <FormInput
            id="upazila"
            name="upazila"
            label="Upazila / area (optional)"
            defaultValue={value(state, "upazila", defaults.upazila)}
            error={state.errors?.upazila}
          />
        </div>
      </fieldset>

      <p className="rounded-xl border border-border bg-primary-soft p-4 text-sm text-muted">
        New services start as Drafts attached to the chosen organization. Source
        references and verification reviews are managed on the service page after
        saving.
      </p>

      <div className="flex flex-wrap gap-4 border-t border-border pt-6">
        <SubmitButton pendingText="Saving...">
          {mode === "create" ? "Create draft service" : "Save changes"}
        </SubmitButton>
        <Link
          href={mode === "edit" && recordId ? `/admin/services/${recordId}` : "/admin/services"}
          className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-border bg-surface px-6 py-2 text-sm font-semibold text-ink hover:bg-primary-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
