import { OpportunityForm } from "../../form";
import { getOpportunityFormValues } from "@/lib/admin/opportunity-service";
import { listOrganizationOptions } from "@/lib/admin/organization-service";

export const metadata = { title: "Edit opportunity" };

export default async function EditOpportunityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [defaults, organizations] = await Promise.all([
    getOpportunityFormValues(id),
    listOrganizationOptions(),
  ]);

  return (
    <div>
      <h2 className="text-3xl font-bold tracking-tight text-ink">Edit opportunity</h2>
      <p className="mt-2 max-w-3xl text-muted">
        Editing a published record with material changes automatically moves it
        to Needs review so it can be verified and published again.
      </p>

      <OpportunityForm
        mode="edit"
        recordId={id}
        organizations={organizations.map((organization) => ({
          id: organization.id,
          name: organization.name,
        }))}
        defaults={defaults}
      />
    </div>
  );
}
