import { OrganizationForm } from "../../form";
import { getOrganizationFormValues } from "@/lib/admin/organization-service";

export const metadata = { title: "Edit organization" };

export default async function EditOrganizationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const defaults = await getOrganizationFormValues(id);

  return (
    <div>
      <h2 className="text-3xl font-bold tracking-tight text-ink">
        Edit organization
      </h2>
      <p className="mt-2 max-w-3xl text-muted">
        Editing a published record with material changes automatically moves it
        to Needs review so it can be verified and published again.
      </p>

      <OrganizationForm mode="edit" recordId={id} defaults={defaults} />
    </div>
  );
}
