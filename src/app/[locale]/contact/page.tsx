import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { pageMetadata } from "@/lib/seo";
import { ContactForm } from "@/components/sections/ContactForm";
import { IstanbulClock } from "@/components/motion/IstanbulClock";
import { siteConfig, whatsappLink, telLink } from "@/config/site";
import { getGalleryImages } from "@/lib/content";
import { localize } from "@/lib/utils";
import { BLUR_DATA_URL } from "@/lib/images";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Meta" });
  return pageMetadata({
    locale,
    path: "/contact",
    title: t("contact.title"),
    description: t("contact.description"),
  });
}

// Reads the gallery from the database: render per request (no DATABASE_URL at build time).
export const dynamic = "force-dynamic";

/** Which of Marwen's gallery photographs stands for the city here (Galata). */
const PHOTO_INDEX = 3;

/**
 * Contact, set like a letterhead: the three ways to reach the desk as plain,
 * large, tappable lines; the city in one photograph; the form on the page
 * beside what to include so a single reply can settle the request.
 */
export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "Contact" });
  const tc = await getTranslations({ locale, namespace: "Common" });
  const gallery = await getGalleryImages();
  const photo = gallery[PHOTO_INDEX] ?? gallery[0];
  const { contact } = siteConfig;

  const lines = [
    { label: tc("whatsapp"), value: contact.phoneDisplay, href: whatsappLink(), external: true },
    { label: tc("callUs"), value: contact.phoneDisplay, href: telLink(), external: false },
    { label: tc("email"), value: contact.email, href: `mailto:${contact.email}`, external: false },
  ];

  return (
    <>
      <section className="shell grid gap-12 pb-16 pt-12 md:pb-24 md:pt-16 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-7">
          <h1 className="hero-rise text-balance text-[2.5rem] font-bold leading-[1.05] tracking-[-0.02em] text-ink sm:text-[3.5rem] rtl:leading-[1.35] rtl:tracking-normal">{t("desk.title")}</h1>
          <p className="mt-5 max-w-xl text-pretty text-lg leading-relaxed text-body">{t("desk.subtitle")}</p>

          <dl className="mt-12">
            {lines.map(({ label, value, href, external }) => (
              <div key={label} className="grid gap-1 border-t border-line py-5 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-baseline sm:gap-6">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="min-w-0">
                  <a
                    href={href}
                    {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    dir="ltr"
                    className="inline-block max-w-full break-words text-[1.5rem] font-medium tracking-tight text-ink underline decoration-transparent underline-offset-[6px] transition-colors hover:decoration-ink sm:text-[1.75rem]"
                  >
                    {value}
                  </a>
                </dd>
              </div>
            ))}
          </dl>

          <p className="border-t border-line pt-5 text-sm text-body">
            <IstanbulClock locale={locale} className="font-semibold tabular-nums text-ink" /> {t("desk.localTime")} ·{" "}
            <a href={contact.mapUrl} target="_blank" rel="noopener noreferrer" className="underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-ink">
              {contact.address.line1}, {contact.address.district}
            </a>
          </p>
        </div>

        {photo && (
          <figure className="lg:col-span-5 lg:pt-2">
            <div className="hero-photo relative aspect-[4/5] overflow-hidden rounded-lg bg-soft">
              <Image src={photo.src} alt={localize(photo.alt, locale)} fill priority sizes="(min-width:1024px) 34rem, 100vw" placeholder="blur" blurDataURL={BLUR_DATA_URL} className="object-cover" />
            </div>
          </figure>
        )}
      </section>

      <section className="border-t border-line bg-soft">
        <div className="shell grid gap-10 py-16 md:py-24 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-4">
            <h2 className="text-[1.75rem] font-bold leading-tight text-ink">{t("desk.formTitle")}</h2>
            <p className="mt-2 text-body">{t("desk.formNote")}</p>
            <p className="mt-8 text-sm font-semibold text-ink">{t("desk.includeTitle")}</p>
            <ul className="mt-3 space-y-2 text-sm text-body">
              {(t.raw("desk.include") as string[]).map((item) => (
                <li key={item} className="flex gap-3">
                  <span aria-hidden className="mt-[0.55rem] h-px w-3 shrink-0 bg-ink/40" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="lg:col-span-8">
            <ContactForm />
          </div>
        </div>
      </section>
    </>
  );
}
