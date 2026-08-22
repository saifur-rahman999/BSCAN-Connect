"use client";

import type { EducationSkillsDTO } from "@/lib/profile/profile-projections";

import { useActionState } from "react";
import { submitEducationSkills } from "./actions";
import { FormInput, ErrorSummary, FormSelect } from "@/components/ui/form-elements";
import { SubmitButton } from "@/components/ui/submit-button";

export function EducationSkillsForm({ defaultValues }: { defaultValues: EducationSkillsDTO }) {
  const [state, action] = useActionState(submitEducationSkills, {});
  
  return (
    <form action={action} className="mt-8 space-y-8" noValidate>
      <ErrorSummary errors={state.errors} message={state.message} />
      
      <input type="hidden" name="updatedAt" value={defaultValues.updatedAt} />
      
      <fieldset className="space-y-6">
        <legend className="text-lg font-semibold text-ink">Education</legend>
        <FormSelect
          id="educationLevel"
          name="educationLevel"
          label="Highest education level"
          defaultValue={defaultValues.educationLevel || ""}
          options={[
            { value: "NONE", label: "No formal education" },
            { value: "PRIMARY", label: "Primary (Class 1-5)" },
            { value: "SECONDARY", label: "Secondary (SSC/O-Level)" },
            { value: "HIGHER_SECONDARY", label: "Higher Secondary (HSC/A-Level)" },
            { value: "DIPLOMA", label: "Diploma" },
            { value: "BACHELORS", label: "Bachelor's Degree" },
            { value: "MASTERS", label: "Master's Degree" },
            { value: "DOCTORATE", label: "Doctorate (PhD)" },
          ]}
          placeholder="Select education level"
          error={state.errors?.educationLevel}
        />
      </fieldset>

      <fieldset className="space-y-6">
        <legend className="text-lg font-semibold text-ink">Skills</legend>
        <p className="text-sm text-muted">Add up to 5 key skills (e.g., Computer Operation, Teaching, Data Entry).</p>
        
        {Array.from({ length: 5 }).map((_, i) => {
          const skillObj = defaultValues.skills[i] || {};
          return (
            <div key={i} className="rounded-md border border-border p-4 space-y-4">
              <h3 className="font-semibold text-ink text-sm">Skill {i + 1}</h3>
              <FormInput
                id={`skill_${i}_name`}
                name={`skill_${i}_name`}
                label="Skill name"
                defaultValue={skillObj.skill || ""}
              />
              <FormSelect
                id={`skill_${i}_proficiency`}
                name={`skill_${i}_proficiency`}
                label="Proficiency (optional)"
                defaultValue={skillObj.proficiency || ""}
                options={[
                  { value: "BEGINNER", label: "Beginner" },
                  { value: "INTERMEDIATE", label: "Intermediate" },
                  { value: "ADVANCED", label: "Advanced" },
                  { value: "EXPERT", label: "Expert" },
                ]}
                placeholder="Select proficiency"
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


