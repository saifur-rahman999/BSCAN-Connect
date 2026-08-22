"use server";

import { z } from "zod";
import { updateSupportNeeds, ConcurrencyError, ProfileValidationError } from "@/lib/profile/profile-service";
import { redirect, unstable_rethrow } from "next/navigation";
import type { FormState } from "@/components/ui/form-elements";

export async function submitSupportNeeds(prevState: FormState, formData: FormData): Promise<FormState> {
  try {
    const needs = [];
    for (let i = 0; i < 5; i++) {
      const category = formData.get(`need_${i}_category`) as string;
      const detail = formData.get(`need_${i}_detail`) as string;
      
      if (category) {
        needs.push({ category, detail: detail || null, priority: i + 1 });
      }
    }

    const rawData = {
      updatedAt: formData.get("updatedAt"),
      needs
    };
    
    await updateSupportNeeds(rawData as never);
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
  
  redirect("/profile?success=support");
}
