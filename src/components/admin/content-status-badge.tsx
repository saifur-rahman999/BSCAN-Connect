import type { ContentStatus } from "@/generated/prisma/client";

const statusPresentation: Record<ContentStatus, { label: string; tone: string }> = {
  DRAFT: {
    label: "Draft",
    tone: "border-border bg-surface text-muted",
  },
  UNDER_REVIEW: {
    label: "Under review",
    tone: "border-warning/40 bg-warning-soft text-warning",
  },
  PUBLISHED: {
    label: "Published",
    tone: "border-primary/30 bg-primary-soft text-primary-strong",
  },
  NEEDS_REVIEW: {
    label: "Needs review",
    tone: "border-warning/40 bg-warning-soft text-warning",
  },
  ARCHIVED: {
    label: "Archived",
    tone: "border-border bg-page text-muted line-through decoration-1",
  },
};

export function ContentStatusBadge({ status }: { status: ContentStatus }) {
  const presentation = statusPresentation[status];

  return (
    <span
      className={`inline-flex min-h-7 w-fit items-center rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] ${presentation.tone}`}
    >
      {presentation.label}
    </span>
  );
}

export function contentStatusLabel(status: ContentStatus): string {
  return statusPresentation[status].label;
}
