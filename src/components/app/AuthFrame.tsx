import type { ReactNode } from "react";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { BrandDisc, BrandLogo } from "./BrandMark";
import { IstanbulClock } from "./IstanbulClock";

/**
 * Sign-in frame shared by the back office and the partner space.
 *
 * Large screens: the logo's navy on one side — the logo drawn large with a
 * point travelling its ring, one line on what the space is for, Istanbul
 * time and support — the form on the other.
 * Phones: a navy band with the logo, and the form rising over it as a sheet.
 */
export function AuthFrame({ space, headline, text, footer, children }: { space: string; headline: string; text: string; footer?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-sea lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:bg-canvas">
      <aside className="relative flex flex-col overflow-hidden bg-sea px-6 pb-14 pt-[max(1.5rem,env(safe-area-inset-top))] text-white lg:min-h-dvh lg:p-12">
        <Link href="/" className="flex items-center gap-2.5 self-start" aria-label={`${siteConfig.name} website`}>
          <BrandDisc className="size-8" />
          <span className="leading-tight">
            <span className="block text-[0.95rem] font-semibold" dir="ltr">
              {siteConfig.name}
              <span className="text-gold">.</span>
            </span>
            <span className="block text-xs text-white/55">{space}</span>
          </span>
        </Link>

        <div className="mx-auto my-6 w-full max-w-[17rem] text-white/90 lg:my-auto lg:max-w-[30rem]">
          <BrandLogo className="w-full" />
        </div>

        <div className="hidden max-w-md lg:block">
          <p className="text-[1.65rem] font-medium leading-snug">{headline}</p>
          <p className="mt-4 text-sm leading-relaxed text-white/65">{text}</p>
          <p className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-white/10 pt-5 text-xs text-white/50">
            <IstanbulClock />
            {footer}
          </p>
        </div>
      </aside>

      <main className="relative -mt-8 flex flex-1 flex-col rounded-t-[1.5rem] bg-canvas px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-9 lg:mt-0 lg:min-h-dvh lg:items-center lg:justify-center lg:rounded-none lg:py-16">
        <div className="mx-auto w-full max-w-sm">{children}</div>
        <p className="mx-auto mt-auto flex w-full max-w-sm flex-wrap gap-x-4 gap-y-1 pt-10 text-xs text-muted lg:hidden">
          <IstanbulClock />
          {footer}
        </p>
      </main>
    </div>
  );
}
