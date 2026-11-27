import { formatMoney } from "@/server/money";

/**
 * Six months of confirmed spend as plain bars. One series, one colour, values
 * written on the bars so nothing depends on hover. Server-rendered SVG-free
 * markup: it prints, it reads in screen readers as a list, and costs no JS.
 */
export function SpendChart({ data, currency = "EUR" }: { data: { month: string; cents: number }[]; currency?: string }) {
  const max = Math.max(...data.map((d) => d.cents), 1);
  const monthLabel = (m: string) => new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`));

  return (
    <ol className="flex h-48 items-end gap-3" aria-label="Confirmed spend per month">
      {data.map((d) => {
        const pct = d.cents > 0 ? Math.max(4, Math.round((d.cents / max) * 100)) : 0;
        return (
          <li key={d.month} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-2">
            <span className="truncate text-center text-xs tabular-nums text-muted">{d.cents > 0 ? formatMoney(d.cents, currency).replace(/\.00$/, "") : ""}</span>
            <span className="block w-full rounded-t-md bg-sea" style={{ height: `${pct}%` }} aria-hidden />
            <span className="border-t border-line pt-1.5 text-center text-xs text-faint">
              {monthLabel(d.month)}
              <span className="sr-only">: {formatMoney(d.cents, currency)}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
