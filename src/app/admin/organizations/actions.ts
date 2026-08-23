"use server";

import { z } from "zod";
import { redirect } from "next/navigation";

import type { FormState } from "@/components/ui/form-elements";
import { requireRole } from "@/lib/auth/authorization";
import {
  ConcurrencyError,
  WorkflowValidationError,
} from "@/lib/admin/concurrency";
import { PublicationBlockedError } from "@/lib/admin/publication-guard";
import { DeadlineValidationError } from "@/lib/admin/deadline";
import { ContentNotFoundError } from "@/lib/admin/content-workflow";
import {
  addOrganizationSource,
  addOrganizationVerification,
  changeOrganizationStatus,
  createOrganization,
  removeOrganizationSource,
  updateOrganization,
} from "@/lib/admin/organization-service";

function collectContacts(formData: FormData) {
  const contacts = [];
  for (let index = 0; index < 5; index += 1) {
    const name = formData.get(`contact_${index}_name`);
    const roleTitle = formData.get(`contact_${index}_roleTitle`);
    const email = formData.get(`contact_${index}_email`);
    const phone = formData.get(`contact_${index}_phone`);
    const isPublic = formData.get(`contact_${index}_isPublic`) === "on";

    if (
      (typeof name === "string" && name.trim() !== "") ||
      (typeof email === "string" && email.trim() !== "") ||
      (typeof phone === "string" && phone.trim() !== "")
    ) {
      contacts.push({
        name: typeof name === "string" ? name : "",
        roleTitle: typeof roleTitle === "string" ? roleTitle : "",
        email: typeof email === "string" ? email : "",
        phone: typeof phone === "string" ? phone : "",
        isPublic,
      });
    }
  }
  return contacts;
}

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
  if (path[0] === "contacts" && typeof path[1] === "number") {
    const rest = path.slice(2).map(String).join("_");
    return rest ? `contact_${path[1]}_${rest}` : `contact_${path[1]}`;
  }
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

export async function createOrganizationAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  let newId: string;
  try {
    await requireRole("BSCAN_ADMIN", "/admin/organizations/new");
    const result = await createOrganization({
      name: formData.get("name"),
      description: formData.get("description"),
      websiteUrl: formData.get("websiteUrl"),
      organizationType: formData.get("organizationType"),
      serviceAreaSummary: formData.get("serviceAreaSummary"),
      accessibilitySummary: formData.get("accessibilitySummary"),
      division: formData.get("division"),
      district: formData.get("district"),
      upazila: formData.get("upazila"),
      contacts: collectContacts(formData),
    });
    newId = result.id;
  } catch (error) {
    return errorResult(error, collectValues(formData));
  }

  redirect(`/admin/organizations/${newId}?notice=created`);
}

export async function updateOrganizationAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = formData.get("id");
  if (typeof id !== "string" || id.trim() === "") {
    return { status: "error", message: "The record identifier is missing." };
  }

  try {
    await requireRole("BSCAN_ADMIN", `/admin/organizations/${id}/edit`);
    await updateOrganization(id, {
      updatedAt: formData.get("updatedAt"),
      name: formData.get("name"),
      description: formData.get("description"),
      websiteUrl: formData.get("websiteUrl"),
      organizationType: formData.get("organizationType"),
      serviceAreaSummary: formData.get("serviceAreaSummary"),
      accessibilitySummary: formData.get("accessibilitySummary"),
      division: formData.get("division"),
      district: formData.get("district"),
      upazila: formData.get("upazila"),
      contacts: collectContacts(formData),
    });
  } catch (error) {
    return errorResult(error, collectValues(formData));
  }

  redirect(`/admin/organizations/${id}?notice=updated`);
}

const statusChangeSchema = z.object({
  id: z.string().trim().min(1),
  targetStatus: z.enum(["UNDER_REVIEW", "PUBLISHED", "DRAFT", "NEEDS_REVIEW", "ARCHIVED"]),
  updatedAt: z.string().trim().min(1),
});

export async function changeOrganizationStatusAction(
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

  if (parsed.data.targetStatus === "ARCHIVED") {
    if (formData.get("confirmArchive") !== "on") {
      return {
        status: "error",
        message:
          "Archiving must be confirmed with the checkbox so the record is intentionally removed from publication.",
      };
    }
  }

  try {
    await requireRole("BSCAN_ADMIN", `/admin/organizations/${parsed.data.id}`);
    await changeOrganizationStatus(parsed.data.id, parsed.data.targetStatus, {
      updatedAt: parsed.data.updatedAt,
    });
  } catch (error) {
    return errorResult(error);
  }

  redirect(`/admin/organizations/${parsed.data.id}?notice=status-${parsed.data.targetStatus.toLowerCase()}`);
}

export async function addOrganizationSourceAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = formData.get("id");
  if (typeof id !== "string" || id.trim() === "") {
    return { status: "error", message: "The record identifier is missing." };
  }

  try {
    await requireRole("BSCAN_ADMIN", `/admin/organizations/${id}`);
    await addOrganizationSource(id, {
      url: formData.get("url"),
      title: formData.get("title"),
      accessedAt: formData.get("accessedAt"),
      sourceDate: formData.get("sourceDate"),
    });
  } catch (error) {
    return errorResult(error);
  }

  redirect(`/admin/organizations/${id}?notice=source-added`);
}

export async function removeOrganizationSourceAction(formData: FormData): Promise<void> {
  const id = formData.get("id");
  const sourceId = formData.get("sourceId");
  if (typeof id !== "string" || typeof sourceId !== "string" || id.trim() === "" || sourceId.trim() === "") {
    redirect(`/admin/organizations?notice=record-missing`);
  }

  await requireRole("BSCAN_ADMIN", `/admin/organizations/${id}`);

  try {
    await removeOrganizationSource(id, sourceId);
  } catch {
    redirect(`/admin/organizations/${id}?notice=source-remove-blocked`);
  }

  redirect(`/admin/organizations/${id}?notice=source-removed`);
}

export async function addOrganizationVerificationAction(
  _prevState: FormState,
  formData: FormData,
): Promise<FormState> {
  const id = formData.get("id");
  if (typeof id !== "string" || id.trim() === "") {
    return { status: "error", message: "The record identifier is missing." };
  }

  try {
    await requireRole("BSCAN_ADMIN", `/admin/organizations/${id}`);
    await addOrganizationVerification(id, {
      status: formData.get("status"),
      verifiedAt: formData.get("verifiedAt"),
      nextReviewAt: formData.get("nextReviewAt"),
      internalNotes: formData.get("internalNotes"),
    });
  } catch (error) {
    return errorResult(error);
  }

  redirect(`/admin/organizations/${id}?notice=verification-added`);
}
