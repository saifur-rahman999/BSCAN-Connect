import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary";

const baseStyles =
  "inline-flex min-h-11 items-center justify-center rounded-xl border px-5 py-3 text-center text-sm font-bold no-underline transition-colors";

const variantStyles: Record<ButtonVariant, string> = {
  primary:
    "border-primary bg-primary text-white hover:border-primary-strong hover:bg-primary-strong",
  secondary:
    "border-border bg-surface text-primary-strong hover:border-primary hover:bg-primary-soft",
};

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      type={type}
      className={`${baseStyles} ${variantStyles[variant]} ${className}`.trim()}
      {...props}
    />
  );
}

export function ButtonLink({
  href,
  children,
  variant = "primary",
}: {
  href: string;
  children: ReactNode;
  variant?: ButtonVariant;
}) {
  return (
    <Link href={href} className={`${baseStyles} ${variantStyles[variant]}`}>
      {children}
    </Link>
  );
}
