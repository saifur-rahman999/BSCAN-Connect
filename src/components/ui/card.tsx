import type { ReactNode } from "react";

export function Card({
  eyebrow,
  title,
  children,
  headingLevel = "h3",
}: {
  eyebrow?: string;
  title: string;
  children: ReactNode;
  headingLevel?: "h2" | "h3";
}) {
  const Heading = headingLevel;

  return (
    <article className="rounded-2xl border border-border bg-surface p-6 shadow-card sm:p-7">
      {eyebrow ? (
        <p className="text-sm font-bold uppercase tracking-[0.14em] text-primary">
          {eyebrow}
        </p>
      ) : null}
      <Heading className="mt-2 text-xl font-bold text-ink">{title}</Heading>
      <div className="mt-3 text-muted">{children}</div>
    </article>
  );
}
