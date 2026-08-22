"use server";

import { z } from "zod";
import { updateAccessibilityPreferences, ConcurrencyError, ProfileValidationError } from "@/lib/profile/profile-service";
import { redirect, unstable_rethrow } from "next/navigation";
import type { FormState } from "@/components/ui/form-elements";

export async function submitAccessibility(prevState: FormState, formData: FormData): Promise<FormState> {
  try {
    const preferences = [];
    for (let i = 0; i < 5; i++) {
      const category = formData.get(`pref_${i}_category`) as string;
      const description = formData.get(`pref_${i}_description`) as string;
      const isRequired = formData.get(`pref_${i}_isRequired`) === "true";
      
      if (category) {
        preferences.push({ category, description: description || null, isRequired });
      }
    }

    const rawData = {
      updatedAt: formData.get("updatedAt"),
      preferences
    };
    
    await updateAccessibilityPreferences(rawData as never);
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
  
  redirect("/profile?success=accessibility");
}
