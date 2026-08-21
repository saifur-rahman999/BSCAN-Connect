import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusBadge } from "@/components/ui/status-badge";

export function PlannedPage({
  eyebrow,
  title,
  description,
  plannedItems,
  privacyNote,
}: {
  eyebrow: string;
  title: string;
  description: string;
  plannedItems: readonly string[];
  privacyNote: string;
}) {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
      <StatusBadge tone="planned">Planned</StatusBadge>
      <p className="mt-6 text-sm font-bold uppercase tracking-[0.16em] text-primary">
        {eyebrow}
      </p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight text-ink sm:text-5xl">
        {title}
      </h1>
      <p className="mt-5 max-w-3xl text-lg text-muted">{description}</p>

      <div className="mt-10 grid gap-5 md:grid-cols-[1.2fr_0.8fr]">
        <Card title="What this area will include" headingLevel="h2">
          <ul className="space-y-3">
            {plannedItems.map((item) => (
              <li key={item} className="flex gap-3">
                <span aria-hidden="true" className="mt-1 font-bold text-primary">
                  —
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Privacy and trust" headingLevel="h2">
          <p>{privacyNote}</p>
        </Card>
      </div>

      <div className="mt-6">
        <EmptyState
          title="No records are available yet"
          description="This Phase 0 page demonstrates the planned structure only. Verified information and working actions will be added in later phases."
        />
      </div>
    </div>
  );
}
