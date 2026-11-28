import Image from "next/image";
import { useTranslations } from "next-intl";
import { CarFront, CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PARTNER_SIGN_IN } from "@/config/nav";
import { BLUR_DATA_URL } from "@/lib/images";
import { cn } from "@/lib/utils";
import { Typewriter } from "@/components/motion/Typewriter";

export type HeroPhoto = { src: string; alt: string };

/*
 * Where each photo sits around the headline on wide screens, its tilt, and
 * how far it drifts up as the page scrolls (different speeds = depth).
 */
const FRAMES = [
  { box: "start-[2%] top-[9%] w-[13.5rem] aspect-[3/4]", tilt: "-3deg", speed: 140 },
  { box: "start-[7%] bottom-[5%] w-[15rem] aspect-[4/3]", tilt: "2deg", speed: 60 },
  { box: "end-[3%] top-[7%] w-[12rem] aspect-[3/4]", tilt: "3deg", speed: 110 },
  { box: "end-[6%] bottom-[8%] w-[15.5rem] aspect-[4/3]", tilt: "-2deg", speed: 170 },
];

/**
 * Home hero. Speaks to the agency in human terms (their travellers, our team
 * on the ground), shows Marwen's own photographs drifting around the
 * headline, and the two moments a partner cares about as small status cards.
 * One primary action; signing in stays a quiet link.
 */
export function Hero({ photos, hotelName }: { photos: HeroPhoto[]; hotelName?: string }) {
  const t = useTranslations("Hero");
  const framed = photos.slice(0, FRAMES.length);

  return (
    <section className="relative isolate overflow-hidden">
      {/* Wide screens: photos around the headline. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 hidden xl:block">
        {framed.map((photo, i) => (
          <div
            key={photo.src}
            className={cn("hero-drift absolute overflow-hidden rounded-lg bg-soft shadow-[0_24px_60px_-20px_rgb(9_16_34/0.35)]", FRAMES[i].box)}
            style={{ "--tilt": FRAMES[i].tilt, "--speed": FRAMES[i].speed, "--delay": `${150 + i * 110}ms` } as React.CSSProperties}
          >
            <Image src={photo.src} alt="" fill priority={i < 2} sizes="16rem" placeholder="blur" blurDataURL={BLUR_DATA_URL} className="object-cover" />
          </div>
        ))}

        {hotelName && (
          <div className="hero-chip absolute bottom-[25%] end-[3%] hidden min-[1400px]:flex items-center gap-3 rounded-2xl border border-white/70 bg-canvas/85 px-4 py-3 shadow-card backdrop-blur-md" style={{ "--delay": "900ms" } as React.CSSProperties}>
            <CircleCheck className="size-5 text-success" aria-hidden />
            <span className="text-start">
              <span className="block text-sm font-semibold text-ink">{t("cardConfirmed")}</span>
              <span className="block text-xs text-muted">
                {hotelName} · {t("cardNights")}
              </span>
            </span>
          </div>
        )}
        <div className="hero-chip absolute start-[4%] top-[48%] hidden min-[1400px]:flex items-center gap-3 rounded-2xl border border-white/70 bg-canvas/85 px-4 py-3 shadow-card backdrop-blur-md" style={{ "--delay": "1150ms" } as React.CSSProperties}>
          <span className="inline-flex size-8 items-center justify-center rounded-full bg-brand text-white">
            <CarFront className="size-4" aria-hidden />
          </span>
          <span className="text-sm font-semibold text-ink">{t("cardDriver")}</span>
        </div>
      </div>

      <div className="shell flex min-h-[min(88svh,52rem)] flex-col items-center justify-center py-16 text-center md:py-24">
        <div className="hero-rise flex max-w-[44rem] flex-col items-center">
          <h1 className="text-balance text-[2.5rem] font-bold leading-[1.04] tracking-[-0.03em] rtl:leading-[1.35] rtl:tracking-normal text-ink sm:text-6xl lg:text-[4.25rem]">{t("title")}</h1>
          <p className="mt-6 min-h-[1.6em] text-lg font-semibold text-brand sm:text-xl">
            {t("typeLead")} <Typewriter words={t.raw("typeWords") as string[]} />
          </p>
          <p className="mt-4 max-w-xl text-pretty text-lg leading-relaxed text-body">{t("subtitle")}</p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            <Button href="/partners" size="lg" className="rounded-full px-8">
              {t("primary")}
            </Button>
            <a href={PARTNER_SIGN_IN} className="text-base font-medium text-ink underline decoration-line-strong underline-offset-[6px] transition-colors hover:decoration-ink">
              {t("secondary")}
            </a>
          </div>
        </div>

        {/* Narrower screens: the same photographs as a strip under the text. */}
        <div aria-hidden className="mt-14 grid w-full max-w-3xl grid-cols-3 gap-3 xl:hidden">
          {framed.slice(0, 3).map((photo, i) => (
            <div key={photo.src} className={cn("hero-photo relative overflow-hidden rounded-lg bg-soft", i === 1 ? "aspect-[3/4] -translate-y-4" : "aspect-[3/4]")}>
              <Image src={photo.src} alt="" fill priority sizes="33vw" placeholder="blur" blurDataURL={BLUR_DATA_URL} className="object-cover" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
