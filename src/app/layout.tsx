import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import "@fontsource-variable/gabarito/wght.css";
import "@fontsource-variable/instrument-sans/wght.css";
import "@fontsource/kalam/latin-400.css";
import "@fontsource/kalam/latin-700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Chal Mitthu, the last-minute party planner", template: "%s | Chal Mitthu" },
  description: "Tell us who's coming and what you can spend. Get an activity, somewhere to eat and a backup.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#a9db6c" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Reading headers makes every page render per request, which a nonce-based CSP requires.
  await headers();
  return (
    <html lang="en-IN">
      <body className="min-h-dvh">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:bg-sheet focus:p-3">Skip to content</a>
        {children}
      </body>
    </html>
  );
}
