const noticeMessages: Record<string, string> = {
  created: "The record was created as a draft.",
  updated: "Changes were saved.",
  "status-under_review": "Status changed to Under review.",
  "status-published": "The record is now published.",
  "status-needs_review": "Status changed to Needs review.",
  "status-draft": "Status restored to Draft.",
  "status-archived": "The record was archived. It remains available here for history only.",
  "source-added": "The source reference was added.",
  "source-removed": "The source reference was removed.",
  "source-remove-blocked":
    "The source could not be removed because evidence that supported publication must be preserved.",
  "verification-added": "A new verification record was appended to the history.",
};

export function NoticeBanner({ notice }: { notice?: string }) {
  if (!notice) return null;
  const message = noticeMessages[notice];
  if (!message) return null;

  return (
    <p
      role="status"
      className="mb-6 rounded-xl border-l-4 border-primary bg-primary-soft p-4 text-sm font-medium text-primary-strong"
    >
      {message}
    </p>
  );
}
