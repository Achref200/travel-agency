import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * A figure with its change against the previous period of the same length.
 * `goodWhen` says which direction is good (decision time going down is good).
 */
export function Kpi({
  label,
  value,
  current,
  previous,
  goodWhen = "up",
  hint,
  featured,
}: {
  label: string;
  value: string;
  current?: number | null;
  previous?: number | null;
  goodWhen?: "up" | "down";
  hint?: string;
  /** The figure that matters most on the screen: navy card, like the partner balance. */
  featured?: boolean;
}) {
  const change = current != null && previous != null && previous !== 0 ? (current - previous) / Math.abs(previous) : null;
  const good = change != null && (goodWhen === "up" ? change >= 0 : change <= 0);
  return (
    <div className={cn("min-w-0 rounded-md border px-4 py-3.5 sm:px-5 sm:py-4", featured ? "relative col-span-2 overflow-hidden border-sea bg-sea text-white xl:col-span-1" : "border-line bg-surface")}>
      {featured && <span aria-hidden className="absolute inset-y-0 start-0 w-1 bg-gold" />}
      <p className={cn("text-[0.8rem] sm:text-sm", featured ? "text-white/65" : "text-muted")}>{label}</p>
      <p className={cn("mt-1 font-bold leading-tight tabular-nums [overflow-wrap:anywhere]", featured ? "text-[1.6rem] text-white" : "text-[1.2rem] text-ink sm:text-[1.6rem]")}>{value}</p>
      <p className="mt-1 flex items-center gap-1 text-xs">
        {change != null ? (
          <>
            <span
              className={cn(
                "inline-flex items-center gap-0.5 font-semibold",
                featured ? (good ? "text-[#7fd8a8]" : "text-[#ff9f8a]") : good ? "text-success" : "text-danger",
              )}
            >
              {change >= 0 ? <ArrowUpRight className="size-3.5" aria-hidden /> : <ArrowDownRight className="size-3.5" aria-hidden />}
              {Math.abs(Math.round(change * 100))}%
            </span>
            <span className={featured ? "text-white/55" : "text-muted"}>vs previous period</span>
          </>
        ) : (
          <span className={featured ? "text-white/55" : "text-muted"}>{hint ?? "No earlier data to compare"}</span>
        )}
      </p>
    </div>
  );
}
