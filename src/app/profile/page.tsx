import type { Metadata } from "next";

import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/authorization";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser("/profile");

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary">
        Protected account area
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-ink sm:text-5xl">
        Your profile
      </h1>
      <p className="mt-5 max-w-3xl text-lg text-muted">
        This Phase 1A page confirms that your session is active. Sensitive disability and support details are not collected here yet.
      </p>

      <div className="mt-10 grid gap-5 md:grid-cols-2">
        <Card title="Account details" headingLevel="h2">
          <dl className="space-y-4">
            <div>
              <dt className="font-bold text-ink">Display name</dt>
              <dd>{user.displayName}</dd>
            </div>
            <div>
              <dt className="font-bold text-ink">Email address</dt>
              <dd className="break-all">{user.email}</dd>
            </div>
          </dl>
        </Card>
        <Card title="Privacy reminder" headingLevel="h2">
          <p>
            B-SCAN Connect does not ask for disability, diagnosis, support needs, or accessibility preferences during registration.
          </p>
        </Card>
      </div>
    </div>
  );
}
