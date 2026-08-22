"use server";

import { z } from "zod";
import { updatePersonalInfo, ConcurrencyError, ProfileValidationError } from "@/lib/profile/profile-service";
import { redirect, unstable_rethrow } from "next/navigation";
import type { FormState } from "@/components/ui/form-elements";

export async function submitPersonalInfo(prevState: FormState, formData: FormData): Promise<FormState> {
  try {
    const rawData = {
      updatedAt: formData.get("updatedAt"),
      displayName: formData.get("displayName"),
      phone: formData.get("phone"),
      preferredLanguage: formData.get("preferredLanguage"),
      preferredContactMethod: formData.get("preferredContactMethod"),
    };
    
    await updatePersonalInfo(rawData as never);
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
  
  redirect("/profile?success=personal");
}
