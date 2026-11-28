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
}: {
  label: string;
  value: string;
  current?: number | null;
  previous?: number | null;
  goodWhen?: "up" | "down";
  hint?: string;
}) {
  const change = current != null && previous != null && previous !== 0 ? (current - previous) / Math.abs(previous) : null;
  const good = change != null && (goodWhen === "up" ? change >= 0 : change <= 0);
  return (
    <div className="rounded-md border border-line bg-surface px-5 py-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-[1.6rem] font-bold leading-tight tabular-nums text-ink">{value}</p>
      <p className="mt-1 flex items-center gap-1 text-xs">
        {change != null ? (
          <>
            <span className={cn("inline-flex items-center gap-0.5 font-semibold", good ? "text-success" : "text-danger")}>
              {change >= 0 ? <ArrowUpRight className="size-3.5" aria-hidden /> : <ArrowDownRight className="size-3.5" aria-hidden />}
              {Math.abs(Math.round(change * 100))}%
            </span>
            <span className="text-muted">vs previous period</span>
          </>
        ) : (
          <span className="text-muted">{hint ?? "No earlier data to compare"}</span>
        )}
      </p>
    </div>
  );
}
