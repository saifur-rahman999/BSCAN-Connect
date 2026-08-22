"use client";

import type { NotificationsDTO } from "@/lib/profile/profile-projections";

import { useActionState } from "react";
import { submitNotifications } from "./actions";
import { ErrorSummary, FormCheckbox } from "@/components/ui/form-elements";
import { SubmitButton } from "@/components/ui/submit-button";

export function NotificationsForm({ defaultValues }: { defaultValues: NotificationsDTO }) {
  const [state, action] = useActionState(submitNotifications, {});
  
  return (
    <form action={action} className="mt-8 space-y-8" noValidate>
      <ErrorSummary errors={state.errors} message={state.message} />
      
      <input type="hidden" name="updatedAt" value={defaultValues.updatedAt} />
      
      <div className="rounded-md bg-yellow-50 p-4 border border-yellow-200">
        <h3 className="text-sm font-medium text-yellow-800">Notice</h3>
        <p className="mt-2 text-sm text-yellow-700">
          Email and SMS delivery are not active in this phase of the platform. You may save your preferences now for when these features launch.
        </p>
      </div>
      
      <fieldset className="space-y-4">
        <legend className="text-lg font-semibold text-ink">Delivery Methods</legend>
        <FormCheckbox
          id="inAppEnabled"
          name="inAppEnabled"
          value="true"
          label="In-App Notifications"
          defaultChecked={defaultValues.inAppEnabled !== false}
        />
        <FormCheckbox
          id="emailEnabled"
          name="emailEnabled"
          value="true"
          label="Email Notifications"
          defaultChecked={defaultValues.emailEnabled === true}
        />
        <FormCheckbox
          id="smsEnabled"
          name="smsEnabled"
          value="true"
          label="SMS Notifications"
          description="Requires a usable phone number in your Personal Information."
          defaultChecked={defaultValues.smsEnabled === true}
        />
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-lg font-semibold text-ink">Event Types</legend>
        <FormCheckbox
          id="potentialMatches"
          name="potentialMatches"
          value="true"
          label="Potential Matches"
          description="Notify me when a new opportunity matches my profile."
          defaultChecked={defaultValues.potentialMatches !== false}
        />
        <FormCheckbox
          id="referralUpdates"
          name="referralUpdates"
          value="true"
          label="Referral Updates"
          description="Notify me about status changes on my referrals."
          defaultChecked={defaultValues.referralUpdates !== false}
        />
        <FormCheckbox
          id="applicationUpdates"
          name="applicationUpdates"
          value="true"
          label="Application Updates"
          description="Notify me about status changes on my applications."
          defaultChecked={defaultValues.applicationUpdates !== false}
        />
        <FormCheckbox
          id="opportunityDeadlines"
          name="opportunityDeadlines"
          value="true"
          label="Opportunity Deadlines"
          description="Remind me before saved opportunities expire."
          defaultChecked={defaultValues.opportunityDeadlines !== false}
        />
      </fieldset>
      
      <div className="flex gap-4 pt-4 border-t border-border">
        <SubmitButton>Save changes</SubmitButton>
        <a href="/profile" className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-border bg-white px-6 py-2 text-sm font-semibold text-ink shadow-sm hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          Cancel
        </a>
      </div>
    </form>
  );
}


