import { requireRole } from "@/lib/auth/authorization";
import { getAuthorizedProfile } from "@/lib/profile/profile-service";
import { toDisabilityInfoDTO } from "@/lib/profile/profile-projections";
import { DisabilityForm } from "./form";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Edit Disability Information - B-SCAN Connect" };

export default async function EditDisabilityPage() {
  await requireRole("PWD_USER");
  const { profile } = await getAuthorizedProfile();
  
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight text-ink">
        Disability Information
      </h1>
      <p className="mt-2 text-muted">
        Sharing this information helps match you with appropriate organizations and support. 
        It is voluntary and will not be shared publicly.
      </p>
      
      <DisabilityForm 
        defaultValues={toDisabilityInfoDTO(profile)}
      />
    </div>
  );
}
