import { useTranslations } from "next-intl";
import { LogIn } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { PARTNER_SIGN_IN } from "@/config/nav";

/** Closing call to action: the two partner entry points, on the brand navy. */
export function CtaBand() {
  const t = useTranslations("Cta");
  return (
    <section className="bg-brand">
      <div className="shell flex flex-col items-start justify-between gap-6 py-14 md:flex-row md:items-center">
        <div className="max-w-xl">
          <h2 className="text-[1.75rem] font-bold leading-tight text-white">{t("title")}</h2>
          <p className="mt-2 text-base text-white/75">{t("subtitle")}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button href="/partners" size="lg" variant="onDark">
            {t("primary")}
          </Button>
          <a href={PARTNER_SIGN_IN} className="inline-flex h-12 items-center gap-2 rounded-sm border border-white/60 px-6 text-base font-medium text-white hover:bg-white/10">
            <LogIn className="size-4" aria-hidden />
            {t("secondary")}
          </a>
        </div>
      </div>
    </section>
  );
}
