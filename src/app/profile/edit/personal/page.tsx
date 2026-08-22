import { requireRole } from "@/lib/auth/authorization";
import { getAuthorizedProfile } from "@/lib/profile/profile-service";
import { toPersonalInfoDTO } from "@/lib/profile/profile-projections";
import { PersonalInfoForm } from "./form";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Edit Personal Information - B-SCAN Connect" };

export default async function EditPersonalPage() {
  await requireRole("PWD_USER");
  const { user, profile } = await getAuthorizedProfile();
  
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight text-ink">
        Personal Information
      </h1>
      <p className="mt-2 text-muted">
        Provide your preferred contact information. Only the display name is required.
      </p>
      
      <PersonalInfoForm 
        defaultValues={toPersonalInfoDTO(user, profile)}
      />
    </div>
  );
}
