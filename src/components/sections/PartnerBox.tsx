import { useTranslations } from "next-intl";
import { LogIn } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { PARTNER_SIGN_IN } from "@/config/nav";

/**
 * Replaces the old price + booking form on hotel and experience pages.
 * Booking happens in the partner space; a deep link takes signed-in partners
 * straight to the same product there.
 */
export function PartnerBox({ partnerHref }: { partnerHref: string }) {
  const t = useTranslations("PartnerBox");
  return (
    <aside className="rounded-md border border-line bg-surface p-6 shadow-card">
      <h2 className="text-lg font-semibold text-ink">{t("title")}</h2>
      <p className="mt-2 text-sm leading-relaxed text-body">{t("body")}</p>
      <div className="mt-5 flex flex-col gap-2.5">
        <a href={`${PARTNER_SIGN_IN}?next=${encodeURIComponent(partnerHref)}`} className="inline-flex h-12 items-center justify-center gap-2 rounded-sm bg-brand px-6 text-base font-medium text-white hover:bg-brand-hover">
          <LogIn className="size-4" aria-hidden />
          {t("signIn")}
        </a>
        <Button href="/partners" variant="secondary" size="lg">
          {t("apply")}
        </Button>
      </div>
      <Link href="/contact" className="mt-4 inline-block text-sm text-muted underline-offset-4 hover:text-ink hover:underline">
        {t("contact")}
      </Link>
    </aside>
  );
}
