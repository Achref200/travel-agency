import type { Metadata } from "next";
import type { CSSProperties } from "react";
import "@fontsource-variable/inter/wght.css";
import "@fontsource-variable/noto-kufi-arabic/wght.css";
import { NextIntlClientProvider, hasLocale } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing, textDirection } from "@/i18n/routing";
import { siteConfig } from "@/config/site";
import { buildAlternates } from "@/lib/seo";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { WhatsappFab } from "@/components/layout/WhatsappFab";
import { Toaster } from "@/components/app/Toaster";
import { NetworkStatus } from "@/components/app/NetworkStatus";
import {
  JsonLd,
  organizationSchema,
  websiteSchema,
} from "@/components/seo/JsonLd";
import "../globals.css";

// Fonts are installed with the project (Fontsource, OFL) instead of fetched
// from Google during the build: the build works without internet access, and
// each subset (latin, latin-ext, arabic…) still loads only when a page needs it.

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Meta" });
  const alternates = buildAlternates("/");

  return {
    metadataBase: new URL(siteConfig.url),
    title: {
      default: t("defaultTitle", { siteName: siteConfig.name }),
      template: t("titleTemplate", { siteName: siteConfig.name }),
    },
    description: t("description"),
    applicationName: siteConfig.name,
    manifest: "/manifest.webmanifest",
    alternates,
    formatDetection: { telephone: true, email: true, address: true },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-image-preview": "large" },
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  // Enable static rendering for this locale.
  setRequestLocale(locale);

  const messages = await getMessages();
  const tc = await getTranslations({ locale, namespace: "Common" });
  const dir = textDirection(locale);

  return (
    <html
      lang={locale}
      dir={dir}
      style={
        (locale === "ar"
          ? { "--font-body": "var(--font-arabic)", "--font-heading": "var(--font-arabic)" }
          : { "--font-heading": "var(--font-body)" }) as unknown as CSSProperties
      }
      suppressHydrationWarning
    >
      <body className="min-h-dvh flex flex-col antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:top-3 focus:start-3 focus:rounded-sm focus:bg-brand focus:text-white focus:px-4 focus:py-2 focus:text-sm"
        >
          {tc("skipToContent")}
        </a>

        <NextIntlClientProvider locale={locale} messages={messages}>
          <JsonLd data={[organizationSchema(), websiteSchema(locale)]} />
          <Header />
          <main id="main" className="flex-1">
            {children}
          </main>
          <Footer />
          <WhatsappFab label={tc("whatsapp")} />
          <Toaster position="bottom-center" />
          <NetworkStatus offline={tc("offline")} back={tc("backOnline")} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
