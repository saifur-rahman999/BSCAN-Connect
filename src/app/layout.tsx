import type { Metadata, Viewport } from "next";

import { AppShell } from "@/components/layout/app-shell";
import { enMessages } from "@/i18n/messages/en";
import { canAccessAdmin } from "@/lib/auth/authorization";
import { getSessionState } from "@/lib/auth/current-user";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: enMessages.brand,
    template: `%s | ${enMessages.brand}`,
  },
  description: enMessages.metadata.description,
  applicationName: enMessages.brand,
  openGraph: {
    type: "website",
    siteName: enMessages.brand,
    title: enMessages.brand,
    description: enMessages.metadata.description,
  },
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#F7FAF8",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const sessionState = await getSessionState();
  const account = sessionState.kind === "active"
    ? {
        displayName: sessionState.user.displayName,
        canAccessAdmin: canAccessAdmin(sessionState.user),
        isPwdUser: sessionState.user.role === "PWD_USER",
      }
    : null;

  return (
    <html lang="en">
      <body>
        <AppShell account={account} hasInactiveSession={sessionState.kind === "inactive"}>
          {children}
        </AppShell>
      </body>
    </html>
  );
}
