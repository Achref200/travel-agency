import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { siteConfig } from "@/config/site";
import { Toaster } from "@/components/app/Toaster";
import { NetworkStatus } from "@/components/app/NetworkStatus";
import "../globals.css";

const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: `Partner space · ${siteConfig.name}`, template: `%s · ${siteConfig.name} partners` },
  robots: { index: false, follow: false },
};

export default function PartnerRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr" className={inter.variable} style={{ ["--font-heading" as string]: "var(--font-body)" }}>
      <body className="min-h-dvh bg-canvas text-ink antialiased">
        {children}
        <Toaster />
        <NetworkStatus />
      </body>
    </html>
  );
}
