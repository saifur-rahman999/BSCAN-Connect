"use server";

import { z } from "zod";
import { redirect } from "next/navigation";

import type { FormState } from "@/components/ui/form-elements";
import { requireRole } from "@/lib/auth/authorization";
import { ConcurrencyError, WorkflowValidationError } from "@/lib/admin/concurrency";
import { PublicationBlockedError } from "@/lib/admin/publication-guard";
import { DeadlineValidationError } from "@/lib/admin/deadline";
import { ContentNotFoundError } from "@/lib/admin/content-workflow";
import {
  addServiceSource,
  addServiceVerification,
  changeServiceStatus,
  createService,
  removeServiceSource,
  updateService,
} from "@/lib/admin/service-service";

function collectValues(formData: FormData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && key !== "updatedAt") {
      values[key] = value;
    }
  }
  return values;
}

function issueToFieldKey(path: PropertyKey[]): string {
  return path.map(String).join("_");
}

function zodFieldErrors(error: z.ZodError): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issueToFieldKey(issue.path);
    (result[key] ??= []).push(issue.message);
  }
  return result;
}

function errorResult(error: unknown, values?: Record<string, string>): FormState {
  if (error instanceof z.ZodError) {
    return { status: "error", errors: zodFieldErrors(error), values };
  }
  if (
    error instanceof ConcurrencyError ||
    error instanceof WorkflowValidationError ||
    error instanceof DeadlineValidationError ||
    error instanceof ContentNotFoundError ||
    error instanceof PublicationBlockedError
  ) {
    return { status: "error", message: error.message, values };
  }
  return {
    status: "error",
    message: "An unexpected error occurred while saving. Please try again.",
    values,
  };
}

export async function createServiceAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  let newId: string;
  try {
    await requireRole("BSCAN_ADMIN", "/admin/services/new");
    const result = await createService({
      organizationId: formData.get("organizationId"),
      title: formData.get("title"),
      summary: formData.get("summary"),
      description: formData.get("description"),
      category: formData.get("category"),
      deliveryMode: formData.get("deliveryMode"),
      accessibilitySummary: formData.get("accessibilitySummary"),
      eligibilitySummary: formData.get("eligibilitySummary"),
      contactInstructions: formData.get("contactInstructions"),
      division: formData.get("division"),
      district: formData.get("district"),
      upazila: formData.get("upazila"),
    });
    newId = result.id;
  } catch (error) {
    return errorResult(error, collectValues(formData));
  }

  redirect(`/admin/services/${newId}?notice=created`);
}

export async function updateServiceAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = formData.get("id");
  if (typeof id !== "string" || id.trim() === "") {
    return { status: "error", message: "The record identifier is missing." };
  }

  try {
    await requireRole("BSCAN_ADMIN", `/admin/services/${id}/edit`);
    await updateService(id, {
      updatedAt: formData.get("updatedAt"),
      organizationId: formData.get("organizationId"),
      title: formData.get("title"),
      summary: formData.get("summary"),
      description: formData.get("description"),
      category: formData.get("category"),
      deliveryMode: formData.get("deliveryMode"),
      accessibilitySummary: formData.get("accessibilitySummary"),
      eligibilitySummary: formData.get("eligibilitySummary"),
      contactInstructions: formData.get("contactInstructions"),
      division: formData.get("division"),
      district: formData.get("district"),
      upazila: formData.get("upazila"),
    });
  } catch (error) {
    return errorResult(error, collectValues(formData));
  }

  redirect(`/admin/services/${id}?notice=updated`);
}

const statusChangeSchema = z.object({
  id: z.string().trim().min(1),
  targetStatus: z.enum(["UNDER_REVIEW", "PUBLISHED", "DRAFT", "NEEDS_REVIEW", "ARCHIVED"]),
  updatedAt: z.string().trim().min(1),
});

export async function changeServiceStatusAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = statusChangeSchema.safeParse({
    id: formData.get("id"),
    targetStatus: formData.get("targetStatus"),
    updatedAt: formData.get("updatedAt"),
  });
  if (!parsed.success) {
    return { status: "error", message: "The status change request is missing required information." };
  }

  if (parsed.data.targetStatus === "ARCHIVED" && formData.get("confirmArchive") !== "on") {
    return {
      status: "error",
      message:
        "Archiving must be confirmed with the checkbox so the record is intentionally removed from publication.",
    };
  }

  try {
    await requireRole("BSCAN_ADMIN", `/admin/services/${parsed.data.id}`);
    await changeServiceStatus(parsed.data.id, parsed.data.targetStatus, {
      updatedAt: parsed.data.updatedAt,
    });
  } catch (error) {
    return errorResult(error);
  }

  redirect(`/admin/services/${parsed.data.id}?notice=status-${parsed.data.targetStatus.toLowerCase()}`);
}

export async function addServiceSourceAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = formData.get("id");
  if (typeof id !== "string" || id.trim() === "") {
    return { status: "error", message: "The record identifier is missing." };
  }

  try {
    await requireRole("BSCAN_ADMIN", `/admin/services/${id}`);
    await addServiceSource(id, {
      url: formData.get("url"),
      title: formData.get("title"),
      accessedAt: formData.get("accessedAt"),
      sourceDate: formData.get("sourceDate"),
    });
  } catch (error) {
    return errorResult(error);
  }

  redirect(`/admin/services/${id}?notice=source-added`);
}

export async function removeServiceSourceAction(formData: FormData): Promise<void> {
  const id = formData.get("id");
  const sourceId = formData.get("sourceId");
  if (typeof id !== "string" || typeof sourceId !== "string" || id.trim() === "" || sourceId.trim() === "") {
    redirect("/admin/services?notice=record-missing");
  }

  await requireRole("BSCAN_ADMIN", `/admin/services/${id}`);

  try {
    await removeServiceSource(id, sourceId);
  } catch {
    redirect(`/admin/services/${id}?notice=source-remove-blocked`);
  }

  redirect(`/admin/services/${id}?notice=source-removed`);
}

export async function addServiceVerificationAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = formData.get("id");
  if (typeof id !== "string" || id.trim() === "") {
    return { status: "error", message: "The record identifier is missing." };
  }

  try {
    await requireRole("BSCAN_ADMIN", `/admin/services/${id}`);
    await addServiceVerification(id, {
      status: formData.get("status"),
      verifiedAt: formData.get("verifiedAt"),
      nextReviewAt: formData.get("nextReviewAt"),
      internalNotes: formData.get("internalNotes"),
    });
  } catch (error) {
    return errorResult(error);
  }

  redirect(`/admin/services/${id}?notice=verification-added`);
}
