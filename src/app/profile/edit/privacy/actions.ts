"use server";

import { z } from "zod";
import { updateMatchingConsent, ConcurrencyError, ProfileValidationError } from "@/lib/profile/profile-service";
import { redirect, unstable_rethrow } from "next/navigation";
import type { FormState } from "@/components/ui/form-elements";

export async function submitPrivacy(prevState: FormState, formData: FormData): Promise<FormState> {
  try {
    const rawData = {
      updatedAt: formData.get("updatedAt"),
      consentToMatching: formData.get("consentToMatching") === "true",
    };
    
    await updateMatchingConsent(rawData as never);
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof z.ZodError) {
      return { status: "error", errors: error.flatten().fieldErrors };
    }
    if (error instanceof ConcurrencyError || error instanceof ProfileValidationError) {
      return { status: "error", message: error.message };
    }
    return { status: "error", message: "An unexpected error occurred while saving." };
  }
  
  redirect("/profile?success=privacy");
}
