import { requireRole } from "@/lib/auth/authorization";
import { db } from "@/lib/db";
import { toNotificationsDTO } from "@/lib/profile/profile-projections";
import { NotificationsForm } from "./form";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Edit Notification Preferences - B-SCAN Connect" };

export default async function EditNotificationsPage() {
  const user = await requireRole("PWD_USER");
  const prefs = await db.notificationPreference.findUnique({
    where: { userId: user.id }
  });
  
  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight text-ink">
        Notification Preferences
      </h1>
      <p className="mt-2 text-muted">
        Choose how and when you want to be notified about updates and opportunities.
      </p>
      
      <NotificationsForm 
        defaultValues={toNotificationsDTO(prefs)}
      />
    </div>
  );
}
