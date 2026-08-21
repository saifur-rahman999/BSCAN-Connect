import type { ReactNode } from "react";

const toneStyles = {
  planned: "border-primary/25 bg-primary-soft text-primary-strong",
  neutral: "border-white/30 bg-white/10 text-white",
  warning: "border-warning/25 bg-warning-soft text-warning",
} as const;

export function StatusBadge({
  children,
  tone = "planned",
}: {
  children: ReactNode;
  tone?: keyof typeof toneStyles;
}) {
  return (
    <span
      className={`inline-flex min-h-7 w-fit items-center rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] ${toneStyles[tone]}`}
    >
      {children}
    </span>
  );
}
