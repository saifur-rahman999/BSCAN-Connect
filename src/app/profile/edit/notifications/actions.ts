"use server";

import { z } from "zod";
import { updateNotificationPreferences, ConcurrencyError, ProfileValidationError } from "@/lib/profile/profile-service";
import { redirect, unstable_rethrow } from "next/navigation";
import type { FormState } from "@/components/ui/form-elements";

export async function submitNotifications(prevState: FormState, formData: FormData): Promise<FormState> {
  try {
    const rawData = {
      updatedAt: formData.get("updatedAt"),
      inAppEnabled: formData.get("inAppEnabled") === "true",
      emailEnabled: formData.get("emailEnabled") === "true",
      smsEnabled: formData.get("smsEnabled") === "true",
      referralUpdates: formData.get("referralUpdates") === "true",
      applicationUpdates: formData.get("applicationUpdates") === "true",
      potentialMatches: formData.get("potentialMatches") === "true",
      opportunityDeadlines: formData.get("opportunityDeadlines") === "true",
    };
    
    await updateNotificationPreferences(rawData as never);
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
  
  redirect("/profile?success=notifications");
}
