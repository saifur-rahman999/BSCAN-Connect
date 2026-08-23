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
  addOpportunitySource,
  addOpportunityVerification,
  changeOpportunityStatus,
  createOpportunity,
  removeOpportunitySource,
  updateOpportunity,
} from "@/lib/admin/opportunity-service";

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

export async function createOpportunityAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  let newId: string;
  try {
    await requireRole("BSCAN_ADMIN", "/admin/opportunities/new");
    const result = await createOpportunity({
      organizationId: formData.get("organizationId"),
      type: formData.get("type"),
      title: formData.get("title"),
      summary: formData.get("summary"),
      description: formData.get("description"),
      applicationUrl: formData.get("applicationUrl"),
      activeFrom: formData.get("activeFrom"),
      deadline: formData.get("deadline"),
      deliveryMode: formData.get("deliveryMode"),
      inclusionClassification: formData.get("inclusionClassification") || "GENERAL_UNVERIFIED",
      disabilityEligibilitySummary: formData.get("disabilityEligibilitySummary"),
      eligibilitySummary: formData.get("eligibilitySummary"),
      educationRequirement: formData.get("educationRequirement"),
      minimumAge: formData.get("minimumAge"),
      maximumAge: formData.get("maximumAge"),
      employmentType: formData.get("employmentType"),
      compensationSummary: formData.get("compensationSummary"),
      division: formData.get("division"),
      district: formData.get("district"),
      upazila: formData.get("upazila"),
    });
    newId = result.id;
  } catch (error) {
    return errorResult(error, collectValues(formData));
  }

  redirect(`/admin/opportunities/${newId}?notice=created`);
}

export async function updateOpportunityAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = formData.get("id");
  if (typeof id !== "string" || id.trim() === "") {
    return { status: "error", message: "The record identifier is missing." };
  }

  try {
    await requireRole("BSCAN_ADMIN", `/admin/opportunities/${id}/edit`);
    await updateOpportunity(id, {
      updatedAt: formData.get("updatedAt"),
      organizationId: formData.get("organizationId"),
      type: formData.get("type"),
      title: formData.get("title"),
      summary: formData.get("summary"),
      description: formData.get("description"),
      applicationUrl: formData.get("applicationUrl"),
      activeFrom: formData.get("activeFrom"),
      deadline: formData.get("deadline"),
      deliveryMode: formData.get("deliveryMode"),
      inclusionClassification: formData.get("inclusionClassification") || "GENERAL_UNVERIFIED",
      disabilityEligibilitySummary: formData.get("disabilityEligibilitySummary"),
      eligibilitySummary: formData.get("eligibilitySummary"),
      educationRequirement: formData.get("educationRequirement"),
      minimumAge: formData.get("minimumAge"),
      maximumAge: formData.get("maximumAge"),
      employmentType: formData.get("employmentType"),
      compensationSummary: formData.get("compensationSummary"),
      division: formData.get("division"),
      district: formData.get("district"),
      upazila: formData.get("upazila"),
    });
  } catch (error) {
    return errorResult(error, collectValues(formData));
  }

  redirect(`/admin/opportunities/${id}?notice=updated`);
}

const statusChangeSchema = z.object({
  id: z.string().trim().min(1),
  targetStatus: z.enum(["UNDER_REVIEW", "PUBLISHED", "DRAFT", "NEEDS_REVIEW", "ARCHIVED"]),
  updatedAt: z.string().trim().min(1),
});

export async function changeOpportunityStatusAction(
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
    await requireRole("BSCAN_ADMIN", `/admin/opportunities/${parsed.data.id}`);
    await changeOpportunityStatus(parsed.data.id, parsed.data.targetStatus, {
      updatedAt: parsed.data.updatedAt,
    });
  } catch (error) {
    return errorResult(error);
  }

  redirect(`/admin/opportunities/${parsed.data.id}?notice=status-${parsed.data.targetStatus.toLowerCase()}`);
}

export async function addOpportunitySourceAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = formData.get("id");
  if (typeof id !== "string" || id.trim() === "") {
    return { status: "error", message: "The record identifier is missing." };
  }

  try {
    await requireRole("BSCAN_ADMIN", `/admin/opportunities/${id}`);
    await addOpportunitySource(id, {
      url: formData.get("url"),
      title: formData.get("title"),
      accessedAt: formData.get("accessedAt"),
      sourceDate: formData.get("sourceDate"),
    });
  } catch (error) {
    return errorResult(error);
  }

  redirect(`/admin/opportunities/${id}?notice=source-added`);
}

export async function removeOpportunitySourceAction(formData: FormData): Promise<void> {
  const id = formData.get("id");
  const sourceId = formData.get("sourceId");
  if (typeof id !== "string" || typeof sourceId !== "string" || id.trim() === "" || sourceId.trim() === "") {
    redirect("/admin/opportunities?notice=record-missing");
  }

  await requireRole("BSCAN_ADMIN", `/admin/opportunities/${id}`);

  try {
    await removeOpportunitySource(id, sourceId);
  } catch {
    redirect(`/admin/opportunities/${id}?notice=source-remove-blocked`);
  }

  redirect(`/admin/opportunities/${id}?notice=source-removed`);
}

export async function addOpportunityVerificationAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = formData.get("id");
  if (typeof id !== "string" || id.trim() === "") {
    return { status: "error", message: "The record identifier is missing." };
  }

  try {
    await requireRole("BSCAN_ADMIN", `/admin/opportunities/${id}`);
    await addOpportunityVerification(id, {
      status: formData.get("status"),
      verifiedAt: formData.get("verifiedAt"),
      nextReviewAt: formData.get("nextReviewAt"),
      internalNotes: formData.get("internalNotes"),
    });
  } catch (error) {
    return errorResult(error);
  }

  redirect(`/admin/opportunities/${id}?notice=verification-added`);
}
