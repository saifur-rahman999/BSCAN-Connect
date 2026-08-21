import type { Metadata, Viewport } from "next";

import { AppShell } from "@/components/layout/app-shell";
import { enMessages } from "@/i18n/messages/en";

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

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
