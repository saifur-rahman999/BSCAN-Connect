"use client";

import Link from "next/link";

import { useActionState } from "react";

import type { FormState } from "@/components/ui/form-elements";
import { ErrorSummary, FormInput, FormSelect, FormTextarea } from "@/components/ui/form-elements";
import { SubmitButton } from "@/components/ui/submit-button";

import { createOpportunityAction, updateOpportunityAction } from "./actions";

export type OpportunityFormDefaults = {
  organizationId: string;
  type: string;
  title: string;
  summary: string;
  description: string;
  applicationUrl: string;
  activeFrom: string;
  deadline: string;
  deliveryMode: string;
  inclusionClassification: string;
  disabilityEligibilitySummary: string;
  eligibilitySummary: string;
  educationRequirement: string;
  minimumAge: string;
  maximumAge: string;
  employmentType: string;
  compensationSummary: string;
  division: string;
  district: string;
  upazila: string;
  updatedAt: string;
};

export type OrganizationOption = { id: string; name: string };

const emptyDefaults: OpportunityFormDefaults = {
  organizationId: "",
  type: "",
  title: "",
  summary: "",
  description: "",
  applicationUrl: "",
  activeFrom: "",
  deadline: "",
  deliveryMode: "NOT_SPECIFIED",
  inclusionClassification: "GENERAL_UNVERIFIED",
  disabilityEligibilitySummary: "",
  eligibilitySummary: "",
  educationRequirement: "",
  minimumAge: "",
  maximumAge: "",
  employmentType: "",
  compensationSummary: "",
  division: "",
  district: "",
  upazila: "",
  updatedAt: "",
};

const typeOptions = [
  { value: "", label: "Select a type" },
  { value: "EMPLOYMENT", label: "Employment" },
  { value: "EDUCATION", label: "Education" },
  { value: "TRAINING", label: "Training" },
  { value: "SCHOLARSHIP", label: "Scholarship" },
];

const deliveryModeOptions = [
  { value: "NOT_SPECIFIED", label: "Not specified" },
  { value: "IN_PERSON", label: "In person" },
  { value: "REMOTE", label: "Remote / online" },
  { value: "HYBRID", label: "Hybrid" },
];

const classificationOptions = [
  {
    value: "GENERAL_UNVERIFIED",
    label: "General (unverified) — not described as disability-specific",
  },
  {
    value: "EXPLICITLY_INCLUSIVE",
    label: "Explicitly inclusive — source confirms disabled people may apply",
  },
  {
    value: "PWD_RESERVED",
    label: "Reserved for persons with disabilities — source confirms reservation",
  },
];

function value(state: FormState, key: string, fallback: string) {
  return state.values?.[key] ?? fallback;
}

export function OpportunityForm({
  mode,
  recordId,
  organizations,
  defaults = emptyDefaults,
}: {
  mode: "create" | "edit";
  recordId?: string;
  organizations: OrganizationOption[];
  defaults?: OpportunityFormDefaults;
}) {
  const [state, action] = useActionState(
    mode === "create" ? createOpportunityAction : updateOpportunityAction,
    {},
  );

  const classification = value(state, "inclusionClassification", defaults.inclusionClassification);
  const requiresInclusionEvidence =
    classification === "PWD_RESERVED" || classification === "EXPLICITLY_INCLUSIVE";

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
          description="Every opportunity belongs to an existing organization."
          placeholder="Select an organization"
          defaultValue={value(state, "organizationId", defaults.organizationId)}
          options={organizations.map((organization) => ({ value: organization.id, label: organization.name }))}
          error={state.errors?.organizationId}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <FormSelect
            id="type"
            name="type"
            label="Opportunity type"
            required
            defaultValue={value(state, "type", defaults.type)}
            options={typeOptions}
            error={state.errors?.type}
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

        <FormInput
          id="title"
          name="title"
          label="Opportunity title"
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
          description="What the opportunity offers and what participating involves. Required for publication."
          defaultValue={value(state, "description", defaults.description)}
          error={state.errors?.description}
        />
      </fieldset>

      <fieldset className="space-y-6 rounded-2xl border border-border bg-surface p-6">
        <legend className="px-2 text-lg font-semibold text-ink">Dates</legend>
        <p className="text-sm text-muted">
          Dates are interpreted in Bangladesh local time. A deadline covers the
          entire selected calendar day; the day itself is still open.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormInput
            id="activeFrom"
            name="activeFrom"
            label="Active from (optional)"
            type="date"
            defaultValue={value(state, "activeFrom", defaults.activeFrom)}
            error={state.errors?.activeFrom}
          />
          <FormInput
            id="deadline"
            name="deadline"
            label="Application deadline (optional)"
            type="date"
            description="Expired opportunities cannot be published."
            defaultValue={value(state, "deadline", defaults.deadline)}
            error={state.errors?.deadline}
          />
        </div>
      </fieldset>

      <fieldset className="space-y-6 rounded-2xl border border-border bg-surface p-6">
        <legend className="px-2 text-lg font-semibold text-ink">Inclusion classification</legend>
        <p className="text-sm text-muted">
          Classify only what sources confirm. “General (unverified)” means the
          opportunity is open generally and is never presented as
          disability-specific.
        </p>
        <FormSelect
          id="inclusionClassification"
          name="inclusionClassification"
          label="Classification"
          required
          defaultValue={classification}
          options={classificationOptions}
          error={state.errors?.inclusionClassification}
        />
        <FormTextarea
          id="disabilityEligibilitySummary"
          name="disabilityEligibilitySummary"
          label={
            requiresInclusionEvidence
              ? "Inclusion evidence summary (required for this classification)"
              : "Inclusion evidence summary (optional)"
          }
          rows={3}
          description={
            requiresInclusionEvidence
              ? "Explain how the sources support this disability-inclusive classification. Publication will be blocked without it."
              : "Required only when the classification states disability inclusion or reservation."
          }
          defaultValue={value(state, "disabilityEligibilitySummary", defaults.disabilityEligibilitySummary)}
          error={state.errors?.disabilityEligibilitySummary}
        />
      </fieldset>

      <fieldset className="space-y-6 rounded-2xl border border-border bg-surface p-6">
        <legend className="px-2 text-lg font-semibold text-ink">Requirements and conditions</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormInput
            id="educationRequirement"
            name="educationRequirement"
            label="Education requirement (optional)"
            maxLength={500}
            defaultValue={value(state, "educationRequirement", defaults.educationRequirement)}
            error={state.errors?.educationRequirement}
          />
          <FormInput
            id="employmentType"
            name="employmentType"
            label="Employment type (optional)"
            description="For example: full-time, part-time, contract."
            maxLength={100}
            defaultValue={value(state, "employmentType", defaults.employmentType)}
            error={state.errors?.employmentType}
          />
          <FormInput
            id="minimumAge"
            name="minimumAge"
            label="Minimum age (optional)"
            type="number"
            min={0}
            max={120}
            defaultValue={value(state, "minimumAge", defaults.minimumAge)}
            error={state.errors?.minimumAge}
          />
          <FormInput
            id="maximumAge"
            name="maximumAge"
            label="Maximum age (optional)"
            type="number"
            min={0}
            max={120}
            defaultValue={value(state, "maximumAge", defaults.maximumAge)}
            error={state.errors?.maximumAge}
          />
        </div>
        <FormTextarea
          id="compensationSummary"
          name="compensationSummary"
          label="Compensation summary (optional)"
          rows={2}
          description="Stated pay, stipend, or benefits as confirmed by sources. Maximum 1000 characters."
          defaultValue={value(state, "compensationSummary", defaults.compensationSummary)}
          error={state.errors?.compensationSummary}
        />
        <FormTextarea
          id="eligibilitySummary"
          name="eligibilitySummary"
          label="Other eligibility notes (optional)"
          rows={2}
          description="Any remaining eligibility conditions in plain language. Maximum 2000 characters."
          defaultValue={value(state, "eligibilitySummary", defaults.eligibilitySummary)}
          error={state.errors?.eligibilitySummary}
        />
        <FormInput
          id="applicationUrl"
          name="applicationUrl"
          label="Application URL (optional)"
          type="url"
          description="Must be an http: or https: URL without embedded credentials."
          defaultValue={value(state, "applicationUrl", defaults.applicationUrl)}
          error={state.errors?.applicationUrl}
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
        New opportunities start as Drafts attached to the chosen organization.
        Source references and verification reviews are managed on the
        opportunity page after saving. B-SCAN Connect never guarantees admission,
        employment, or scholarship outcomes.
      </p>

      <div className="flex flex-wrap gap-4 border-t border-border pt-6">
        <SubmitButton pendingText="Saving...">
          {mode === "create" ? "Create draft opportunity" : "Save changes"}
        </SubmitButton>
        <Link
          href={mode === "edit" && recordId ? `/admin/opportunities/${recordId}` : "/admin/opportunities"}
          className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-border bg-surface px-6 py-2 text-sm font-semibold text-ink hover:bg-primary-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
