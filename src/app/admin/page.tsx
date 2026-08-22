import type { Metadata } from "next";

import { Card } from "@/components/ui/card";
import { requirePermission } from "@/lib/auth/authorization";

export const metadata: Metadata = { title: "Administration" };

export default async function AdminPage() {
  const user = await requirePermission("user:manage", "/admin");

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary">
        Authorization demonstration
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-ink sm:text-5xl">
        Administration
      </h1>
      <p className="mt-5 max-w-3xl text-lg text-muted">
        Welcome, {user.displayName}. Your B-SCAN administrator role permits access to this protected foundation.
      </p>
      <div className="mt-10">
        <Card title="Phase 1A scope" headingLevel="h2">
          <p>
            Organization, service, opportunity, user-management, publishing, audit, and analytics interfaces are intentionally not implemented in this phase.
          </p>
        </Card>
      </div>
    </div>
  );
}
