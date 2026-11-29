/**
 * One-series bar chart, server-rendered markup (no chart library, no JS).
 * Values are printed on the bars so nothing depends on hover; zero bars keep
 * their slot so the time axis stays honest. Bars are the logo's navy; the
 * latest one (the period still running) is gold.
 */
export function BarChart({ data, format, label }: { data: { label: string; value: number }[]; format: (v: number) => string; label: string }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <ol className="flex h-52 items-end gap-1.5 sm:gap-2.5" aria-label={label}>
      {data.map((d, i) => {
        const pct = d.value > 0 ? Math.max(3, Math.round((d.value / max) * 100)) : 0;
        return (
          <li key={d.label} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-1.5">
            <span className="hidden truncate text-center text-[0.7rem] tabular-nums text-muted sm:block">{d.value > 0 ? format(d.value) : ""}</span>
            <span className={`block w-full rounded-t-[4px] transition-[height] duration-500 ${i === data.length - 1 ? "bg-gold" : "bg-brand"}`} style={{ height: `${pct}%` }} aria-hidden />
            <span className="truncate border-t border-line pt-1.5 text-center text-[0.7rem] text-muted">
              {d.label}
              <span className="sr-only">: {format(d.value)}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
