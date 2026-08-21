import type { Metadata } from "next";

import { PlannedPage } from "@/components/planned-page";

export const metadata: Metadata = { title: "My Applications" };

export default function ApplicationsPage() {
  return (
    <PlannedPage
      eyebrow="Personal progress"
      title="My Applications"
      description="Keep a private record of applications from initial interest through review, assessment, offer, and a final outcome."
      plannedItems={[
        "Track preparing, applied, review, and interview or assessment stages",
        "Record whether an offer was accepted or declined",
        "Keep private notes and important dates together",
      ]}
      privacyNote="Application status and notes belong to the user and will not appear in public analytics or listings."
    />
  );
}
