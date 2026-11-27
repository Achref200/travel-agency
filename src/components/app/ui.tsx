import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Presentational kit shared by the partner space and the back office.
 * Server components only — no client JavaScript ships for any of this.
 */

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-[1.75rem]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Panel({ title, actions, children, className, flush }: { title?: string; actions?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) {
  return (
    <section className={cn("rounded-xl border border-line bg-surface", className)}>
      {(title || actions) && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          {title && <h2 className="text-[0.95rem] font-semibold text-ink">{title}</h2>}
          {actions}
        </div>
      )}
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}

const TONES = {
  gold: "bg-gold/15 text-gold-deep",
  green: "bg-success/12 text-success",
  red: "bg-danger/10 text-danger",
  grey: "bg-ink/[0.06] text-muted",
  navy: "bg-sea/10 text-sea",
} as const;

export type Tone = keyof typeof TONES;

export function Badge({ tone = "grey", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap", TONES[tone])}>{children}</span>;
}

export const BOOKING_STATUS: Record<string, { label: string; tone: Tone }> = {
  PENDING: { label: "Awaiting decision", tone: "gold" },
  APPROVED: { label: "Confirmed", tone: "green" },
  REJECTED: { label: "Not confirmed", tone: "red" },
  CANCELLED: { label: "Cancelled", tone: "grey" },
};

export const VOUCHER_STATUS: Record<string, { label: string; tone: Tone }> = {
  ISSUED: { label: "Valid", tone: "green" },
  REDEEMED: { label: "Used", tone: "navy" },
  REVOKED: { label: "Revoked", tone: "red" },
};

export const APPLICATION_STATUS: Record<string, { label: string; tone: Tone }> = {
  EMAIL_UNVERIFIED: { label: "Email not confirmed", tone: "grey" },
  PENDING_REVIEW: { label: "To review", tone: "gold" },
  APPROVED: { label: "Approved", tone: "green" },
  REJECTED: { label: "Rejected", tone: "red" },
};

export function StatusBadge({ map, status }: { map: Record<string, { label: string; tone: Tone }>; status: string }) {
  const s = map[status] ?? { label: status, tone: "grey" as const };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="font-medium text-ink">{title}</p>
      {children && <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

/** Definition list for record details. */
export function Details({ items }: { items: [label: string, value: ReactNode][] }) {
  const shown = items.filter(([, v]) => v !== null && v !== undefined && v !== "");
  return (
    <dl className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
      {shown.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-faint">{label}</dt>
          <dd className="mt-0.5 break-words text-sm text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

// ── Tables ────────────────────────────────────────────────────────────────

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-sm">{children}</table>
    </div>
  );
}

export function Th({ children, align = "left", className }: { children?: ReactNode; align?: "left" | "right"; className?: string }) {
  return (
    <th className={cn("border-b border-line px-4 py-2.5 text-xs font-medium text-faint", align === "right" ? "text-right" : "text-left", className)}>
      {children}
    </th>
  );
}

export function Td({ children, align = "left", className }: { children?: ReactNode; align?: "left" | "right"; className?: string }) {
  return <td className={cn("border-b border-line/70 px-4 py-3 align-middle", align === "right" && "text-right tabular-nums", className)}>{children}</td>;
}

/** Signed money cell: credits in green, debits in ink, aligned on the decimal. */
export function Amount({ cents, formatted, signed }: { cents: number; formatted: string; signed?: boolean }) {
  return (
    <span className={cn("tabular-nums", signed && cents > 0 && "text-success", signed && cents < 0 && "text-ink")}>
      {signed && cents > 0 ? "+" : ""}
      {formatted}
    </span>
  );
}

// ── Links & buttons (server-safe) ─────────────────────────────────────────

const BUTTON =
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 whitespace-nowrap";

export const buttonStyles = {
  primary: cn(BUTTON, "bg-ink text-canvas hover:bg-sea"),
  secondary: cn(BUTTON, "border border-line bg-surface text-ink hover:border-ink/30 hover:bg-ink/[0.03]"),
  danger: cn(BUTTON, "border border-danger/30 bg-surface text-danger hover:bg-danger/5"),
  ghost: cn(BUTTON, "text-muted hover:bg-ink/5 hover:text-ink"),
};

export function ButtonLink({ href, variant = "secondary", children, ...rest }: { href: string; variant?: keyof typeof buttonStyles; children: ReactNode; download?: boolean; prefetch?: boolean }) {
  return (
    <Link href={href} className={buttonStyles[variant]} {...rest}>
      {children}
    </Link>
  );
}

// ── Filters & pagination (plain GET forms: shareable URLs, no client JS) ────

export function FilterBar({ children, action }: { children: ReactNode; action: string }) {
  return (
    <form action={action} method="get" className="flex flex-wrap items-end gap-3 border-b border-line px-5 py-4">
      {children}
      <button type="submit" className={buttonStyles.secondary}>
        Apply
      </button>
      <Link href={action} className={buttonStyles.ghost}>
        Reset
      </Link>
    </form>
  );
}

export function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-[9rem] flex-col gap-1 text-xs text-faint">
      {label}
      {children}
    </label>
  );
}

export const filterInput = "h-9 rounded-lg border border-line bg-surface px-2.5 text-sm text-ink outline-none focus:border-ink";

export function Pagination({ page, pages, total, href }: { page: number; pages: number; total: number; href: (page: number) => string }) {
  if (pages <= 1) return <p className="px-5 py-3 text-xs text-faint">{total} result{total === 1 ? "" : "s"}</p>;
  return (
    <nav className="flex items-center justify-between gap-3 px-5 py-3 text-sm" aria-label="Pagination">
      <span className="text-xs text-faint">
        Page {page} of {pages}, {total} results
      </span>
      <div className="flex gap-2">
        {page > 1 ? <Link className={buttonStyles.secondary} href={href(page - 1)}>Previous</Link> : null}
        {page < pages ? <Link className={buttonStyles.secondary} href={href(page + 1)}>Next</Link> : null}
      </div>
    </nav>
  );
}

/** Keep current filters when paging. */
export function withParams(base: string, params: Record<string, string | undefined>, patch: Record<string, string | number>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...patch })) if (v !== undefined && v !== "") sp.set(k, String(v));
  const qs = sp.toString();
  return qs ? `${base}?${qs}` : base;
}
