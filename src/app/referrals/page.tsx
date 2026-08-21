import type { Metadata } from "next";

import { PlannedPage } from "@/components/planned-page";

export const metadata: Metadata = { title: "My Referrals" };

export default function ReferralsPage() {
  return (
    <PlannedPage
      eyebrow="Coordinated support"
      title="My Referrals"
      description="Request appropriate assistance from B-SCAN and follow each referral through a clear, accountable status history."
      plannedItems={[
        "Submit a referral request with informed consent",
        "Respond when a referral officer needs more information",
        "Review status history without exposing internal case notes",
      ]}
      privacyNote="Referral details will be private to the user and specifically authorized B-SCAN personnel."
    />
  );
}
