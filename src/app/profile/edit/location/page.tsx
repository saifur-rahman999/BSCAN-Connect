import { requireRole } from "@/lib/auth/authorization";
import { toLocationInfoDTO } from "@/lib/profile/profile-projections";
import { getAuthorizedProfile } from "@/lib/profile/profile-service";
import { LocationInfoForm } from "./form";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Edit Location Preferences - B-SCAN Connect" };

export default async function EditLocationPage() {
  await requireRole("PWD_USER");
  const { profile } = await getAuthorizedProfile();
  
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight text-ink">
        Location & Delivery Preferences
      </h1>
      <p className="mt-2 text-muted">
        This information helps match you with relevant organizations and opportunities. Exact street addresses are not collected.
      </p>
      
      <LocationInfoForm 
        defaultValues={toLocationInfoDTO(profile)}
      />
    </div>
  );
}
