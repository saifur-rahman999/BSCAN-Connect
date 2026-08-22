"use server";

import { z } from "zod";
import { updateDisabilityInfo, ConcurrencyError, ProfileValidationError } from "@/lib/profile/profile-service";
import { redirect, unstable_rethrow } from "next/navigation";
import type { FormState } from "@/components/ui/form-elements";

export async function submitDisabilityInfo(prevState: FormState, formData: FormData): Promise<FormState> {
  try {
    const disabilities = [];
    for (let i = 0; i < 3; i++) {
      const category = formData.get(`disability_${i}_category`) as string;
      const selfDescription = formData.get(`disability_${i}_selfDescription`) as string;
      
      if (category) {
        disabilities.push({ category, selfDescription: selfDescription || null });
      }
    }

    const rawData = {
      updatedAt: formData.get("updatedAt"),
      disabilities
    };
    
    await updateDisabilityInfo(rawData as never);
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
  
  redirect("/profile?success=disability");
}
