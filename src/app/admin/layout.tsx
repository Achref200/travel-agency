import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { Inter } from "next/font/google";
import { siteConfig } from "@/config/site";
import { Toaster } from "@/components/app/Toaster";
import { NetworkStatus } from "@/components/app/NetworkStatus";
import "../globals.css";

const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-body",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: `Admin · ${siteConfig.name}`,
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      dir="ltr"
      className={inter.variable}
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
