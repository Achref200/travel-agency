import type { Metadata, Viewport } from "next";
import type { CSSProperties } from "react";
import "@fontsource-variable/inter/wght.css";
import { siteConfig } from "@/config/site";
import { Toaster } from "@/components/app/Toaster";
import { NetworkStatus } from "@/components/app/NetworkStatus";
import "../globals.css";


export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: `Admin · ${siteConfig.name}`,
  robots: { index: false, follow: false },
};

/** Panels draw edge to edge on iPhone; the tab bar and sheets pad themselves by the safe areas. */
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      dir="ltr"
      style={{ ["--font-heading"]: "var(--font-body)" } as CSSProperties}
      suppressHydrationWarning
    >
      <body className="min-h-dvh bg-canvas text-ink antialiased">
        {children}
        <Toaster />
        <NetworkStatus />
      </body>
    </html>
  );
}
