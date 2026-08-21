import type { Metadata } from "next";

import { PlannedPage } from "@/components/planned-page";

export const metadata: Metadata = { title: "Opportunities" };

export default function OpportunitiesPage() {
  return (
    <PlannedPage
      eyebrow="Education and livelihoods"
      title="Opportunities"
      description="Discover employment, education, training, and scholarship opportunities with evidence-based disability-inclusion labels."
      plannedItems={[
        "Distinguish reserved, explicitly inclusive, and unverified-general opportunities",
        "Show deadlines, locations, delivery methods, and source dates",
        "Explain potential matches without guaranteeing eligibility or selection",
      ]}
      privacyNote="A general opportunity will never be described as disability-specific without supporting evidence."
    />
  );
}
