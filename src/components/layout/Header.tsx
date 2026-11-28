"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Menu, X, MessageCircle, LogIn } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { mainNav, PARTNER_SIGN_IN } from "@/config/nav";
import { siteConfig, whatsappLink } from "@/config/site";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { Logo } from "./Logo";

export function Header() {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Lock body scroll while the mobile menu is open.
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <>
      {/*
        Glass bar. At the top of the page it spans the width; once the page
        scrolls it gathers into a floating pill (Airbnb's collapsing bar), so
        the content stays visible around it. The open mobile menu keeps the
        full bar so the panel below lines up with it.
      */}
      <header data-collapsed={scrolled && !menuOpen ? "" : undefined} className="group/nav sticky top-0 z-50 px-0 transition-[padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] data-[collapsed]:px-3 data-[collapsed]:pt-3">
      <div
        className={cn(
          // min-w-max: never narrower than its content. When a language needs more
          // than the collapsed max-width, min-width wins (CSS), so labels can
          // never be pushed out of the pill whatever their length.
          "mx-auto flex min-w-max items-center justify-between gap-6 border transition-[max-width,height,border-radius,background-color,box-shadow,border-color,padding] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
          "h-16 max-w-[1440px] border-transparent bg-canvas/80 px-5 backdrop-blur-xl backdrop-saturate-150 md:h-20 sm:px-8 lg:px-10 xl:px-6 2xl:px-10",
          "group-data-[collapsed]/nav:h-14 group-data-[collapsed]/nav:max-w-6xl group-data-[collapsed]/nav:rounded-full group-data-[collapsed]/nav:border-white/60 group-data-[collapsed]/nav:bg-canvas/70 group-data-[collapsed]/nav:px-4 group-data-[collapsed]/nav:shadow-[0_8px_30px_rgb(9_16_34/0.10)] md:group-data-[collapsed]/nav:h-16 sm:group-data-[collapsed]/nav:px-5",
          menuOpen && "border-b-line bg-canvas",
        )}
      >
        {/* Brand */}
        <Link href="/" aria-label={siteConfig.name} className="shrink-0 whitespace-nowrap">
          <Logo className="text-2xl transition-[font-size] duration-500 md:text-[1.7rem] md:group-data-[collapsed]/nav:text-[1.4rem]" />
        </Link>

        {/* Desktop nav */}
        <nav className="hidden xl:flex items-center gap-1" aria-label="Primary">
          {mainNav.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              className={cn(
                "whitespace-nowrap px-3 py-2 text-[0.95rem] font-medium rounded-full transition-colors 2xl:px-3.5",
                isActive(item.href) ? "text-ink bg-strong" : "text-muted hover:text-ink hover:bg-soft",
              )}
            >
              {t(item.key)}
            </Link>
          ))}
        </nav>

        {/* Desktop actions */}
        <div className="hidden xl:flex shrink-0 items-center gap-2">
          <LanguageSwitcher />
          <a href={PARTNER_SIGN_IN} className="inline-flex h-10 items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-[0.95rem] font-medium text-ink hover:bg-soft">
            <LogIn className="size-4" aria-hidden />
            {t("signIn")}
          </a>
          <Button href="/partners" size="sm" className="rounded-full">
            {t("becomePartner")}
          </Button>
        </div>

        {/* Mobile toggle */}
        <button
          type="button"
          className="xl:hidden inline-flex items-center justify-center size-10 -me-2 text-ink"
          aria-label={menuOpen ? t("close") : t("menu")}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
        >
          {menuOpen ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
        </div>
      </header>

      {/* Mobile overlay menu — rendered as a SIBLING of <header> on purpose:
          the header's backdrop-blur establishes a containing block for fixed
          descendants, which would trap this panel inside the ~64px bar and
          strip its background. Keeping it outside anchors it to the viewport. */}
      <div
        className={cn(
          "xl:hidden fixed inset-x-0 top-16 md:top-20 bottom-0 z-40 bg-canvas transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          menuOpen
            ? "opacity-100 translate-y-0"
            : "pointer-events-none opacity-0 -translate-y-2",
        )}
      >
        <div className="shell flex flex-col h-full py-8">
          <LanguageSwitcher
            variant="inline"
            className="mb-6 border-b border-line/70 pb-6"
            onSelect={() => setMenuOpen(false)}
          />
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            {mainNav.map((item) => (
              <Link
                key={item.key}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={cn(
                  "text-xl font-semibold py-3 border-b border-line-soft",
                  isActive(item.href) ? "text-brand" : "text-ink",
                )}
                              >
                {t(item.key)}
              </Link>
            ))}
          </nav>

          <div className="mt-auto flex flex-col gap-4 pt-8">
            <Button href="/partners" size="lg" onClick={() => setMenuOpen(false)}>
              {t("becomePartner")}
            </Button>
            <a href={PARTNER_SIGN_IN} className="inline-flex h-12 items-center justify-center gap-2 rounded-sm border border-ink text-base font-medium text-ink">
              <LogIn className="size-4" aria-hidden />
              {t("signIn")}
            </a>
            <a
              href={whatsappLink()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 text-muted hover:text-ink"
            >
              <MessageCircle className="size-4" />
              {siteConfig.contact.phoneDisplay}
            </a>
          </div>
        </div>
      </div>
    </>
  );
}
