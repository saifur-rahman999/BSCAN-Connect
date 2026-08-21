import type { Metadata } from "next";

import { PlannedPage } from "@/components/planned-page";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <PlannedPage
      eyebrow="Needs and preferences"
      title="Profile"
      description="Privately record support needs, accessibility preferences, skills, education, location, and matching consent."
      plannedItems={[
        "Control optional personal and accessibility details",
        "Review what information contributes to matching",
        "Manage language, delivery, and notification preferences",
      ]}
      privacyNote="Sensitive profile fields will require authentication, authorization, and explicit purpose-limited use."
    />
  );
}
