"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const adminSections = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/organizations", label: "Organizations" },
  { href: "/admin/services", label: "Services" },
  { href: "/admin/opportunities", label: "Opportunities" },
] as const;

const adminLinkStyles =
  "flex min-h-11 items-center rounded-lg border border-transparent px-3 py-2 text-sm font-semibold text-ink no-underline hover:bg-primary-soft hover:text-primary-strong";
const currentStyles =
  "border-border bg-primary-soft text-primary-strong underline decoration-2 underline-offset-4";

export function isAdminSectionCurrent(pathname: string, href: string) {
  if (href === "/admin") {
    return pathname === "/admin";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Administration sections">
      <ul className="flex flex-wrap gap-2 lg:flex-col">
        {adminSections.map((section) => {
          const isCurrent = isAdminSectionCurrent(pathname, section.href);
          return (
            <li key={section.href}>
              <Link
                href={section.href}
                aria-current={isCurrent ? "page" : undefined}
                className={`${adminLinkStyles} ${isCurrent ? currentStyles : ""}`.trim()}
              >
                {section.label}
                {isCurrent ? <span className="sr-only"> (current section)</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
