import { useTranslations } from "next-intl";
import { BadgeCheck } from "lucide-react";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";

/**
 * Official registrations (TÜRSAB licence, ministry, IATA), as one quiet line.
 * Renders nothing until a real number is set in siteConfig.credentials.
 */
export function Credentials({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  const t = useTranslations("Credentials");
  const { tursab, ministry, iata } = siteConfig.credentials;
  const items = [
    tursab && t("tursab", { number: tursab }),
    ministry && t("ministry", { number: ministry }),
    iata && t("iata", { number: iata }),
  ].filter((x): x is string => Boolean(x));
  if (items.length === 0) return null;

  return (
    <p className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-sm", tone === "dark" ? "text-white/70" : "text-muted", className)}>
      <span className={cn("inline-flex items-center gap-1.5 font-medium", tone === "dark" ? "text-white" : "text-ink")}>
        <BadgeCheck className="size-4 text-gold" aria-hidden />
        {t("label")}
      </span>
      {items.map((item) => (
        <span key={item} dir="auto">
          {item}
        </span>
      ))}
    </p>
  );
}
