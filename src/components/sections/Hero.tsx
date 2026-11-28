import Image from "next/image";
import { useTranslations } from "next-intl";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PARTNER_SIGN_IN } from "@/config/nav";
import { BLUR_DATA_URL } from "@/lib/images";
import { Typewriter } from "@/components/motion/Typewriter";

/**
 * Home hero. Says who the site is for (travel agencies) in the first line and
 * offers the only two things a visitor can do here: apply or sign in. The
 * photo is Marwen's own (from the gallery), not stock.
 */
export function Hero({ image, imageAlt }: { image: string | null; imageAlt: string }) {
  const t = useTranslations("Hero");

  return (
    <section className="border-b border-line-soft">
      <div className="shell grid items-center gap-10 py-12 md:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16">
        <div className="hero-rise">
          <h1 className="text-[2.25rem] font-bold leading-[1.1] tracking-tight text-ink sm:text-5xl lg:text-[3.25rem]">{t("title")}</h1>
          <p className="mt-4 min-h-[1.75em] text-xl font-semibold text-brand sm:text-2xl">
            {t("typeLead")} <Typewriter words={t.raw("typeWords") as string[]} />
          </p>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-body">{t("subtitle")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button href="/partners" size="lg">
              {t("primary")}
            </Button>
            <a href={PARTNER_SIGN_IN} className="inline-flex h-12 items-center gap-2 rounded-sm border border-ink px-6 text-base font-medium text-ink hover:bg-soft">
              <LogIn className="size-4" aria-hidden />
              {t("secondary")}
            </a>
          </div>
          <p className="mt-6 max-w-lg text-sm text-muted">{t("note")}</p>
        </div>
        {image && (
          <div className="hero-photo relative aspect-[4/3] overflow-hidden rounded-md bg-soft lg:aspect-[5/4]">
            <Image src={image} alt={imageAlt} fill priority sizes="(min-width: 1024px) 40rem, 100vw" placeholder="blur" blurDataURL={BLUR_DATA_URL} className="object-cover" />
          </div>
        )}
      </div>
    </section>
  );
}
