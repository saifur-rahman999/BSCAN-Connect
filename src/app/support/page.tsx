import type { Metadata } from "next";

import { PlannedPage } from "@/components/planned-page";

export const metadata: Metadata = { title: "Find Support" };

export default function SupportPage() {
  return (
    <PlannedPage
      eyebrow="Service discovery"
      title="Find Support"
      description="Explore verified organizations and services using clear categories, locations, delivery methods, and accessibility information."
      plannedItems={[
        "Search and filter published organizations and services",
        "Review eligibility, accessibility, source, and verification details",
        "Request a referral when a service supports coordinated access",
      ]}
      privacyNote="Public service pages will never reveal a person's disability profile, saved items, or referral history."
    />
  );
}
