"use client";

import Link from "next/link";

import { useActionState } from "react";

import type { FormState } from "@/components/ui/form-elements";
import {
  ErrorSummary,
  FormCheckbox,
  FormInput,
  FormTextarea,
} from "@/components/ui/form-elements";
import { SubmitButton } from "@/components/ui/submit-button";

import {
  createOrganizationAction,
  updateOrganizationAction,
} from "./actions";

export type OrganizationFormDefaults = {
  name: string;
  description: string;
  websiteUrl: string;
  organizationType: string;
  serviceAreaSummary: string;
  accessibilitySummary: string;
  division: string;
  district: string;
  upazila: string;
  contacts: {
    name: string;
    roleTitle: string;
    email: string;
    phone: string;
    isPublic: boolean;
  }[];
  updatedAt: string;
};

const emptyDefaults: OrganizationFormDefaults = {
  name: "",
  description: "",
  websiteUrl: "",
  organizationType: "",
  serviceAreaSummary: "",
  accessibilitySummary: "",
  division: "",
  district: "",
  upazila: "",
  contacts: [],
  updatedAt: "",
};

function value(state: FormState, key: string, fallback: string) {
  return state.values?.[key] ?? fallback;
}

export function OrganizationForm({
  mode,
  recordId,
  defaults = emptyDefaults,
}: {
  mode: "create" | "edit";
  recordId?: string;
  defaults?: OrganizationFormDefaults;
}) {
  const [state, action] = useActionState(
    mode === "create" ? createOrganizationAction : updateOrganizationAction,
    {},
  );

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
        <legend className="px-2 text-lg font-semibold text-ink">Organization details</legend>
        <FormInput
          id="name"
          name="name"
          label="Organization name"
          required
          maxLength={200}
          defaultValue={value(state, "name", defaults.name)}
          error={state.errors?.name}
        />
        <FormTextarea
          id="description"
          name="description"
          label="Description"
          required
          description="What the organization does, who it supports, and anything a person would need to understand before contacting it. Required for publication (at least 10 characters)."
          defaultValue={value(state, "description", defaults.description)}
          error={state.errors?.description}
        />
        <FormInput
          id="websiteUrl"
          name="websiteUrl"
          label="Website (optional)"
          type="url"
          description="Must be an http: or https: URL without embedded usernames or passwords."
          defaultValue={value(state, "websiteUrl", defaults.websiteUrl)}
          error={state.errors?.websiteUrl}
        />
      </fieldset>

      <fieldset className="space-y-6 rounded-2xl border border-border bg-surface p-6">
        <legend className="px-2 text-lg font-semibold text-ink">Classification and coverage</legend>
        <FormInput
          id="organizationType"
          name="organizationType"
          label="Organization type (optional)"
          description="For example: NGO, DPO, school, training institute, hospital. Maximum 100 characters."
          maxLength={100}
          defaultValue={value(state, "organizationType", defaults.organizationType)}
          error={state.errors?.organizationType}
        />
        <FormTextarea
          id="serviceAreaSummary"
          name="serviceAreaSummary"
          label="Service area summary (optional)"
          description="Where the organization works, in plain language. Maximum 500 characters."
          rows={3}
          defaultValue={value(state, "serviceAreaSummary", defaults.serviceAreaSummary)}
          error={state.errors?.serviceAreaSummary}
        />
        <FormTextarea
          id="accessibilitySummary"
          name="accessibilitySummary"
          label="Accessibility summary (optional)"
          description="Known accessibility features or barriers of the organization itself. Maximum 1500 characters. Record only what sources confirm; never infer."
          defaultValue={value(state, "accessibilitySummary", defaults.accessibilitySummary)}
          error={state.errors?.accessibilitySummary}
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

      <fieldset className="space-y-6 rounded-2xl border border-border bg-surface p-6">
        <legend className="px-2 text-lg font-semibold text-ink">Contacts</legend>
        <p className="text-sm text-muted">
          Up to five contact entries. A contact marked public may appear in the
          published record; private contacts stay internal. Publishing requires
          either one public contact with an email or phone number, or a website.
        </p>

        {[0, 1, 2, 3, 4].map((index) => {
          const contact = defaults.contacts[index];
          const hasError =
            !!state.errors?.[`contact_${index}_name`] ||
            !!state.errors?.[`contact_${index}_email`] ||
            !!state.errors?.[`contact_${index}_phone`];

          return (
            <div
              key={index}
              className={`space-y-4 rounded-xl border p-4 ${
                hasError ? "border-error" : "border-border"
              }`}
            >
              <h3 className="text-sm font-bold text-ink">Contact {index + 1}</h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormInput
                  id={`contact_${index}_name`}
                  name={`contact_${index}_name`}
                  label="Name"
                  defaultValue={value(
                    state,
                    `contact_${index}_name`,
                    contact?.name ?? "",
                  )}
                  error={state.errors?.[`contact_${index}_name`]}
                />
                <FormInput
                  id={`contact_${index}_roleTitle`}
                  name={`contact_${index}_roleTitle`}
                  label="Role or title (optional)"
                  defaultValue={value(
                    state,
                    `contact_${index}_roleTitle`,
                    contact?.roleTitle ?? "",
                  )}
                  error={state.errors?.[`contact_${index}_roleTitle`]}
                />
                <FormInput
                  id={`contact_${index}_email`}
                  name={`contact_${index}_email`}
                  label="Email (optional)"
                  type="email"
                  defaultValue={value(
                    state,
                    `contact_${index}_email`,
                    contact?.email ?? "",
                  )}
                  error={state.errors?.[`contact_${index}_email`]}
                />
                <FormInput
                  id={`contact_${index}_phone`}
                  name={`contact_${index}_phone`}
                  label="Phone (optional)"
                  type="tel"
                  defaultValue={value(
                    state,
                    `contact_${index}_phone`,
                    contact?.phone ?? "",
                  )}
                  error={state.errors?.[`contact_${index}_phone`]}
                />
              </div>
              <FormCheckbox
                id={`contact_${index}_isPublic`}
                name={`contact_${index}_isPublic`}
                label="This contact may be shown publicly after publication"
                defaultChecked={contact?.isPublic ?? false}
              />
            </div>
          );
        })}
        {state.errors?.["contacts"] ? (
          <p className="text-sm font-medium text-error">{state.errors["contacts"][0]}</p>
        ) : null}
      </fieldset>

      <p className="rounded-xl border border-border bg-primary-soft p-4 text-sm text-muted">
        New records start as Drafts. After saving you can add source references,
        record verification reviews, and move the record through review to
        publication. The URL-friendly slug is generated once and stays stable
        even if the name changes later.
      </p>

      <div className="flex flex-wrap gap-4 border-t border-border pt-6">
        <SubmitButton pendingText="Saving...">
          {mode === "create" ? "Create draft organization" : "Save changes"}
        </SubmitButton>
        <Link
          href={mode === "edit" && recordId ? `/admin/organizations/${recordId}` : "/admin/organizations"}
          className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-border bg-surface px-6 py-2 text-sm font-semibold text-ink hover:bg-primary-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}
