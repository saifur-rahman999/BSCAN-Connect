import type { Metadata } from "next";

import { PlannedPage } from "@/components/planned-page";

export const metadata: Metadata = { title: "Notifications" };

export default function NotificationsPage() {
  return (
    <PlannedPage
      eyebrow="Relevant updates"
      title="Notifications"
      description="Receive understandable in-app updates about referrals, applications, potential matches, and records that have changed."
      plannedItems={[
        "Choose in-app and email notification preferences",
        "Open the relevant record directly from an update",
        "Mark notifications as read without losing history",
      ]}
      privacyNote="Notification text will avoid unnecessary disability details and other sensitive profile information."
    />
  );
}
