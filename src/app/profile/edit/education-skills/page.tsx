import { requireRole } from "@/lib/auth/authorization";
import { getAuthorizedProfile } from "@/lib/profile/profile-service";
import { toEducationSkillsDTO } from "@/lib/profile/profile-projections";
import { EducationSkillsForm } from "./form";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Edit Education & Skills - B-SCAN Connect" };

export default async function EditEducationSkillsPage() {
  await requireRole("PWD_USER");
  const { profile } = await getAuthorizedProfile();
  
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight text-ink">
        Education & Skills
      </h1>
      <p className="mt-2 text-muted">
        Provide information about your educational background and practical skills.
      </p>
      
      <EducationSkillsForm 
        defaultValues={toEducationSkillsDTO(profile)}
      />
    </div>
  );
}
