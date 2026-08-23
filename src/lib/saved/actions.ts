"use server";

import { saveRecord, removeSavedRecord } from "@/lib/saved/saved-service";
import {
  SavedItemValidationError,
  SavedTargetUnavailableError,
} from "@/lib/saved/saved-service";

export type SavedActionState = {
  status: "idle" | "success" | "error";
  message?: string;
};

export const idleSavedActionState: SavedActionState = { status: "idle" };

/**
 * Server action for save/remove from public detail pages. All authorization
 * happens inside the service (exact PWD_USER role; guests are redirected to a
 * sanitized sign-in path, other roles receive a genuine 403).
 */
export async function toggleSaveAction(
  _prevState: SavedActionState,
  formData: FormData,
): Promise<SavedActionState> {
  const itemType = String(formData.get("itemType") ?? "");
  const targetId = String(formData.get("targetId") ?? "");
  const intent = String(formData.get("intent") ?? "save");
  const returnTo = String(formData.get("returnTo") ?? "");

  try {
    if (intent === "remove") {
      await removeSavedRecord({ itemType, targetId });
      return { status: "success", message: "Removed from your saved items." };
    }
    await saveRecord({ itemType, targetId }, returnTo);
    return { status: "success", message: "Added to your saved items." };
  } catch (error) {
    if (
      error instanceof SavedTargetUnavailableError ||
      error instanceof SavedItemValidationError
    ) {
      return { status: "error", message: error.message };
    }
    // Authorization redirects/403s propagate untouched; everything else is a
    // sanitized generic failure. Raw database errors are never exposed.
    throw error;
  }
}
