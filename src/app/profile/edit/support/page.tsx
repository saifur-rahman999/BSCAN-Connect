import { requireRole } from "@/lib/auth/authorization";
import { getAuthorizedProfile } from "@/lib/profile/profile-service";
import { toSupportNeedsDTO } from "@/lib/profile/profile-projections";
import { SupportNeedsForm } from "./form";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Edit Support Needs - B-SCAN Connect" };

export default async function EditSupportPage() {
  await requireRole("PWD_USER");
  const { profile } = await getAuthorizedProfile();
  
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight text-ink">
        Support Needs
      </h1>
      <p className="mt-2 text-muted">
        Identify the services, aids, or support you are currently seeking.
      </p>
      
      <SupportNeedsForm 
        defaultValues={toSupportNeedsDTO(profile)}
      />
    </div>
  );
}
