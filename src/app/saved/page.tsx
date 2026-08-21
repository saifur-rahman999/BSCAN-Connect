import type { Metadata } from "next";

import { PlannedPage } from "@/components/planned-page";

export const metadata: Metadata = { title: "Saved" };

export default function SavedPage() {
  return (
    <PlannedPage
      eyebrow="Personal shortlist"
      title="Saved"
      description="Keep useful organizations, services, and opportunities in one private shortlist for later review."
      plannedItems={[
        "Save and remove public records",
        "See when a saved record needs review or has been archived",
        "Move from a saved item to an application or referral when appropriate",
      ]}
      privacyNote="Saved items are private account data and are not shared with listed organizations."
    />
  );
}
