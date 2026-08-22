"use server";

import { z } from "zod";
import { updateEducationSkills, ConcurrencyError, ProfileValidationError } from "@/lib/profile/profile-service";
import { redirect, unstable_rethrow } from "next/navigation";
import type { FormState } from "@/components/ui/form-elements";

export async function submitEducationSkills(prevState: FormState, formData: FormData): Promise<FormState> {
  try {
    const skills = [];
    for (let i = 0; i < 5; i++) {
      const skill = formData.get(`skill_${i}_name`) as string;
      const proficiency = formData.get(`skill_${i}_proficiency`) as string;
      
      if (skill) {
        skills.push({ skill, proficiency: proficiency || null });
      }
    }

    const rawData = {
      updatedAt: formData.get("updatedAt"),
      educationLevel: formData.get("educationLevel"),
      skills
    };
    
    await updateEducationSkills(rawData as never);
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
  
  redirect("/profile?success=education-skills");
}
