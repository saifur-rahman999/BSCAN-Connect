import { requireRole } from "@/lib/auth/authorization";

import { getAuthorizedProfile } from "@/lib/profile/profile-service";
import { calculateMatchingReadiness } from "@/lib/profile/matching-readiness";
import Link from "next/link";
import { SuccessSummary } from "@/components/ui/form-elements";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "My Profile - B-SCAN Connect" };

export default async function ProfilePage({ searchParams }: { searchParams: { success?: string } }) {
  const user = await requireRole("PWD_USER");
  const { profile } = await getAuthorizedProfile();

  const readiness = calculateMatchingReadiness(profile as never);

  const successMessages: Record<string, string> = {
    personal: "Personal information saved successfully.",
    location: "Location preferences saved successfully.",
    support: "Support needs saved successfully.",
    "education-skills": "Education & skills saved successfully.",
    opportunities: "Opportunity preferences saved successfully.",
    accessibility: "Accessibility preferences saved successfully.",
    disability: "Disability information saved successfully.",
    notifications: "Notification preferences saved successfully.",
    privacy: "Privacy and matching consent saved successfully.",
  };

  const message = searchParams.success ? successMessages[searchParams.success] : undefined;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <SuccessSummary message={message} />

      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary">Protected account area</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-ink">My Profile</h1>
          <p className="mt-2 text-base text-muted">Welcome, {user.displayName}</p>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left Column: Readiness and Consent */}
        <div className="space-y-6 lg:col-span-1">
          <div className="rounded-md border border-border bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-ink">Matching Readiness</h2>
            <p className="mt-2 text-3xl font-bold text-primary">{readiness.preparedCount} / {readiness.totalCount}</p>
            <p className="mt-1 text-sm text-muted">{readiness.explanation}</p>

            {readiness.missingSections.length > 0 && (
              <div className="mt-4">
                <h3 className="text-sm font-medium text-ink">Missing sections:</h3>
                <ul className="mt-2 list-inside list-disc text-sm text-muted">
                  {readiness.missingSections.map(s => <li key={s}>{s}</li>)}
                </ul>
              </div>
            )}
          </div>

          <div className="rounded-md border border-border bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold text-ink">Matching Consent</h2>
            <div className="mt-4">
              {profile?.consentToMatching ? (
                <span className="inline-flex items-center rounded-md bg-green-50 px-2 py-1 text-xs font-medium text-green-700 ring-1 ring-inset ring-green-600/20">
                  Consent Granted
                </span>
              ) : (
                <span className="inline-flex items-center rounded-md bg-gray-50 px-2 py-1 text-xs font-medium text-gray-600 ring-1 ring-inset ring-gray-500/10">
                  Not Granted
                </span>
              )}
            </div>
            <p className="mt-2 text-xs text-muted">
              {profile?.consentToMatching
                ? "Your profile is eligible to be matched with opportunities."
                : "You must grant consent to receive referrals."}
            </p>
            <Link href="/profile/edit/privacy" className="mt-4 inline-block text-sm font-medium text-primary hover:underline">
              Manage consent &rarr;
            </Link>
          </div>
        </div>

        {/* Right Column: Sections */}
        <div className="space-y-4 lg:col-span-2">
          <SectionCard
            title="Personal Information"
            desc="Name, preferred language, contact methods."
            href="/profile/edit/personal"
            isComplete={true}
          />
          <SectionCard
            title="Location & Delivery"
            desc="Where you want to access services or opportunities."
            href="/profile/edit/location"
            isComplete={readiness.sections.find(s => s.id === "location")?.isPrepared}
          />
          <SectionCard
            title="Support Needs"
            desc="Services, aids, or support you require."
            href="/profile/edit/support"
            isComplete={readiness.sections.find(s => s.id === "support")?.isPrepared}
          />
          <SectionCard
            title="Education & Skills"
            desc="Academic background and practical skills."
            href="/profile/edit/education-skills"
            isComplete={readiness.sections.find(s => s.id === "education")?.isPrepared}
          />
          <SectionCard
            title="Opportunity Preferences"
            desc="What kinds of roles or programs you want."
            href="/profile/edit/opportunities"
            isComplete={readiness.sections.find(s => s.id === "opportunities")?.isPrepared}
          />
          <SectionCard
            title="Accessibility Preferences"
            desc="Your requirements for effective participation."
            href="/profile/edit/accessibility"
            isComplete={readiness.sections.find(s => s.id === "accessibility")?.isPrepared}
          />
          <SectionCard
            title="Disability Information"
            desc="Voluntary disclosure of disability categories."
            href="/profile/edit/disability"
            isComplete={!!profile && profile.disabilities.length > 0}
            hideIndicator={true}
          />
          <SectionCard
            title="Notification Preferences"
            desc="Manage how you receive alerts and updates."
            href="/profile/edit/notifications"
            isComplete={true}
            hideIndicator={true}
          />
        </div>
      </div>
    </div>
  );
}

function SectionCard({ title, desc, href, isComplete, hideIndicator }: { title: string, desc: string, href: string, isComplete?: boolean, hideIndicator?: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-md border border-border bg-white p-4 shadow-sm hover:border-primary focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2">
      <div>
        <div className="flex items-center gap-2">
          <Link href={href} className="text-base font-semibold text-ink outline-none before:absolute before:inset-0">
            {title}
          </Link>
          {!hideIndicator && (
            isComplete ? (
              <span className="inline-flex items-center rounded-full bg-green-50 px-2 py-1 text-xs font-medium text-green-700 ring-1 ring-inset ring-green-600/20">
                <svg aria-hidden="true" className="mr-1 h-3 w-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                Completed
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20">
                <svg aria-hidden="true" className="mr-1 h-3 w-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" /></svg>
                Action required
              </span>
            )
          )}
        </div>
        <p className="mt-1 text-sm text-muted">{desc}</p>
      </div>
      <div className="text-muted" aria-hidden="true">
        &rarr;
      </div>
    </div>
  );
}
