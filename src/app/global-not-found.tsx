import type { Metadata } from "next";

import NotFound from "@/app/not-found";
import { AppShell } from "@/components/layout/app-shell";

import "./globals.css";

export const metadata: Metadata = {
  title: "Page not found | B-SCAN Connect",
  description: "The requested B-SCAN Connect page could not be found.",
};

export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body>
        <AppShell>
          <NotFound />
        </AppShell>
      </body>
    </html>
  );
}
