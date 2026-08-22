"use server";

import { z } from "zod";
import { updateOpportunityPreferences, ConcurrencyError, ProfileValidationError } from "@/lib/profile/profile-service";
import { redirect, unstable_rethrow } from "next/navigation";
import type { FormState } from "@/components/ui/form-elements";

export async function submitOpportunities(prevState: FormState, formData: FormData): Promise<FormState> {
  try {
    const opportunityTypes = formData.getAll("opportunityTypes") as string[];

    const rawData = {
      updatedAt: formData.get("updatedAt"),
      opportunityTypes,
      willingnessToRelocate: formData.get("willingnessToRelocate") || null,
      generalAvailability: formData.get("generalAvailability") || null,
    };
    
    await updateOpportunityPreferences(rawData as never);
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
  
  redirect("/profile?success=opportunities");
}
