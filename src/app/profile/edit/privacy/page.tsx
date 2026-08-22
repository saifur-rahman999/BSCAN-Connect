import { requireRole } from "@/lib/auth/authorization";
import { getAuthorizedProfile } from "@/lib/profile/profile-service";
import { toPrivacyDTO } from "@/lib/profile/profile-projections";
import { PrivacyForm } from "./form";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Edit Privacy & Consent - B-SCAN Connect" };

export default async function EditPrivacyPage() {
  await requireRole("PWD_USER");
  const { profile } = await getAuthorizedProfile();
  
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight text-ink">
        Privacy & Consent
      </h1>
      <p className="mt-2 text-muted">
        Manage your privacy settings and consent for matching.
      </p>
      
      <PrivacyForm 
        defaultValues={toPrivacyDTO(profile)}
      />
    </div>
  );
}
