import { AppHeader } from "@/components/layout/app-header";
import type { HeaderAccount } from "@/components/layout/app-header";
import { enMessages } from "@/i18n/messages/en";

export function AppShell({
  children,
  account = null,
  hasInactiveSession = false,
}: Readonly<{
  children: React.ReactNode;
  account?: HeaderAccount | null;
  hasInactiveSession?: boolean;
}>) {
  return (
    <div className="flex min-h-screen flex-col">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <AppHeader account={account} hasInactiveSession={hasInactiveSession} />
      <main id="main-content" tabIndex={-1} className="flex-1">
        {children}
      </main>
      <footer className="border-t border-border bg-surface">
        <div className="mx-auto grid w-full max-w-7xl gap-3 px-4 py-8 text-sm text-muted sm:px-6 md:grid-cols-2 lg:px-8">
          <p>
            <span className="font-bold text-ink">{enMessages.brand}</span> — Academic prototype.
          </p>
          <p className="md:text-right">{enMessages.footer.disclaimer}</p>
        </div>
      </footer>
    </div>
  );
}
