"use server";

import { z } from "zod";
import { updateLocationInfo, ConcurrencyError, ProfileValidationError } from "@/lib/profile/profile-service";
import { redirect, unstable_rethrow } from "next/navigation";
import type { FormState } from "@/components/ui/form-elements";

export async function submitLocationInfo(prevState: FormState, formData: FormData): Promise<FormState> {
  try {
    const preferredLocations = [];
    for (let i = 0; i < 3; i++) {
      const purpose = formData.get(`pref_${i}_purpose`) as string;
      const division = formData.get(`pref_${i}_division`) as string;
      const district = formData.get(`pref_${i}_district`) as string;
      const upazila = formData.get(`pref_${i}_upazila`) as string;
      
      if (division || district || upazila) {
        preferredLocations.push({ purpose: purpose || "BOTH", division, district, upazila });
      }
    }

    const rawData = {
      updatedAt: formData.get("updatedAt"),
      division: formData.get("division"),
      district: formData.get("district"),
      upazila: formData.get("upazila"),
      preferredDeliveryMode: formData.get("preferredDeliveryMode"),
      preferredLocations
    };
    
    await updateLocationInfo(rawData as never);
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
  
  redirect("/profile?success=location");
}
