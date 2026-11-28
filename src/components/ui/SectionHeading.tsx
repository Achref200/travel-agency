import { cn } from "@/lib/utils";

/**
 * Section title and optional one-line description. Design system: 28px bold
 * title, muted subtitle, no eyebrow labels, no entrance animation. `eyebrow`
 * is accepted for older call sites and intentionally not rendered.
 */
export function SectionHeading({
  title,
  subtitle,
  align = "start",
  tone = "light",
  className,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: "center" | "start";
  /** "light" = on a light background (dark text); "dark" = on a dark section. */
  tone?: "light" | "dark";
  className?: string;
}) {
  return (
    <div className={cn("max-w-2xl", align === "center" ? "mx-auto text-center" : "text-start", className)}>
      <h2 className={cn("text-[1.75rem] font-bold leading-tight md:text-[2rem]", tone === "dark" ? "text-white" : "text-ink")}>{title}</h2>
      {subtitle && <p className={cn("mt-3 text-base leading-relaxed md:text-lg", tone === "dark" ? "text-white/75" : "text-muted")}>{subtitle}</p>}
    </div>
  );
}
