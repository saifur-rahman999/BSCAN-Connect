import { requireRole } from "@/lib/auth/authorization";
import { getAuthorizedProfile } from "@/lib/profile/profile-service";
import { toAccessibilityDTO } from "@/lib/profile/profile-projections";
import { AccessibilityForm } from "./form";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Edit Accessibility Preferences - B-SCAN Connect" };

export default async function EditAccessibilityPage() {
  await requireRole("PWD_USER");
  const { profile } = await getAuthorizedProfile();
  
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight text-ink">
        Accessibility Preferences
      </h1>
      <p className="mt-2 text-muted">
        Document your accessibility requirements for organizations and potential employers.
      </p>
      
      <AccessibilityForm 
        defaultValues={toAccessibilityDTO(profile)}
      />
    </div>
  );
}
