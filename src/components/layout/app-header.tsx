"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { enMessages } from "@/i18n/messages/en";
import { primaryNavigation } from "@/lib/navigation";

const brandLinkStyles =
  "inline-flex min-h-11 w-fit items-center rounded-lg px-2 text-xl font-bold tracking-[-0.02em] text-primary no-underline hover:bg-primary-soft hover:text-primary-strong";
const navigationLinkStyles =
  "flex min-h-11 items-center rounded-lg px-3 py-2 text-sm font-semibold text-ink no-underline hover:bg-primary-soft hover:text-primary-strong";
const currentPageStyles =
  "bg-primary-soft text-primary-strong underline decoration-2 underline-offset-4";

export function isNavigationItemCurrent(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppHeader() {
  const pathname = usePathname();
  const isHomePage = pathname === "/";

  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8 xl:flex-row xl:items-center xl:justify-between">
        <Link
          href="/"
          aria-current={isHomePage ? "page" : undefined}
          aria-label={`${enMessages.brand} home`}
          className={`${brandLinkStyles} ${isHomePage ? currentPageStyles : ""}`.trim()}
        >
          {enMessages.brand}
        </Link>

        <nav aria-label={enMessages.navigation.label}>
          <ul className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
            {primaryNavigation.map((item) => {
              const isCurrent = isNavigationItemCurrent(pathname, item.href);

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isCurrent ? "page" : undefined}
                    className={`${navigationLinkStyles} ${isCurrent ? currentPageStyles : ""}`.trim()}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </header>
  );
}
