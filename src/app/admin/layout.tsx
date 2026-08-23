import type { Metadata } from "next";

import { AdminNav } from "@/components/admin/admin-nav";
import { requireRole } from "@/lib/auth/authorization";

export const metadata: Metadata = { title: "Administration" };

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await requireRole("BSCAN_ADMIN", "/admin");

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary">
        B-SCAN administration
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-ink sm:text-5xl">
        Administration
      </h1>
      <p className="mt-3 max-w-3xl text-lg text-muted">
        Signed in as {user.displayName}. Administrator tools for organizations,
        services, and opportunities with source evidence, verification history,
        publication control, and audit logging.
      </p>

      <div className="mt-8 grid gap-8 border-t border-border pt-8 lg:grid-cols-[16rem_1fr]">
        <aside>
          <AdminNav />
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
