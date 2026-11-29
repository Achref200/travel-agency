import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Presentational kit shared by the partner space and the back office.
 * Server components only — no client JavaScript ships for any of this.
 *
 * Follows the design tokens in globals.css (Airbnb structure, Marwen navy):
 * 8px controls (rounded-sm), 14px cards (rounded-md), hairline borders, flat
 * surfaces, one shadow (shadow-card) reserved for things that float.
 */

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3 md:mb-8 md:gap-4">
      <div className="min-w-0">
        <h1 className="text-[1.5rem] font-bold leading-tight text-ink md:text-[1.75rem]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-[0.95rem] text-muted md:mt-2 md:text-base">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Panel({ title, actions, children, className, flush }: { title?: string; actions?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) {
  return (
    <section className={cn("rounded-md border border-line bg-surface", className)}>
      {(title || actions) && (
        <div className="flex items-center justify-between gap-3 border-b border-line-soft px-4 py-3.5 md:px-6 md:py-4">
          {title && <h2 className="text-base font-semibold text-ink">{title}</h2>}
          {actions}
        </div>
      )}
      <div className={flush ? "" : "p-4 md:p-6"}>{children}</div>
    </section>
  );
}

const TONES = {
  gold: "bg-gold-soft text-gold-deep",
  green: "bg-success/10 text-success",
  red: "bg-danger/10 text-danger",
  grey: "bg-strong text-muted",
  navy: "bg-brand-soft text-brand",
} as const;

export type Tone = keyof typeof TONES;

export function Badge({ tone = "grey", children }: { tone?: Tone; children: ReactNode }) {
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold leading-none whitespace-nowrap", TONES[tone])}>{children}</span>;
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
      <p className="text-base font-semibold text-ink">{title}</p>
      {children && <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">{children}</p>}
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}

/** Definition list for record details. */
export function Details({ items }: { items: [label: string, value: ReactNode][] }) {
  const shown = items.filter(([, v]) => v !== null && v !== undefined && v !== "");
  return (
    <dl className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2">
      {shown.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="mt-0.5 break-words text-base text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

// ── Tables ────────────────────────────────────────────────────────────────

/**
 * Data table on desktop; on phones each row becomes a card (see .data-table
 * in globals.css): the first cell leads, the rest wrap below it, amounts
 * align to the end. No sideways scrolling on a phone.
 */
export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="md:overflow-x-auto">
      <table className="data-table w-full border-collapse text-sm md:min-w-[680px]">{children}</table>
    </div>
  );
}

export function Th({ children, align = "left", className }: { children?: ReactNode; align?: "left" | "right"; className?: string }) {
  return (
    <th className={cn("border-b border-line bg-soft px-4 py-3 text-xs font-semibold text-muted", align === "right" ? "text-right" : "text-left", className)}>
      {children}
    </th>
  );
}

export function Td({ children, align = "left", className }: { children?: ReactNode; align?: "left" | "right"; className?: string }) {
  return <td className={cn("border-b border-line-soft px-4 py-3.5 align-middle text-ink", align === "right" && "text-right tabular-nums", className)}>{children}</td>;
}

/** Signed money cell: credits in green with a plus sign, debits in ink. */
export function Amount({ cents, formatted, signed }: { cents: number; formatted: string; signed?: boolean }) {
  return (
    <span className={cn("tabular-nums", signed && cents > 0 && "font-medium text-success")}>
      {signed && cents > 0 ? "+" : ""}
      {formatted}
    </span>
  );
}

// ── Buttons (server-safe) ──────────────────────────────────────────────────

const BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-sm font-medium transition-[color,background-color,border-color,transform] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-40 whitespace-nowrap";
/** 44px on phones (thumb-sized), 40px from 768px. */
const MD = "h-11 px-4 text-sm md:h-10";

export const buttonStyles = {
  /** Main action of a screen. */
  primary: cn(BUTTON, MD, "bg-brand text-white hover:bg-brand-hover"),
  /** Outlined, for secondary actions. */
  secondary: cn(BUTTON, MD, "border border-ink bg-surface text-ink hover:bg-soft"),
  /** Destructive confirmation. */
  danger: cn(BUTTON, MD, "bg-danger text-white hover:bg-danger-hover"),
  /** Destructive trigger that opens a confirmation. */
  dangerOutline: cn(BUTTON, MD, "border border-danger/40 bg-surface text-danger hover:bg-danger/5"),
  /** Text-only, underlined on hover. */
  ghost: cn(BUTTON, MD, "px-2 text-ink underline-offset-4 hover:underline"),
  /** Large primary for forms that end a flow (sign in, request reservation). */
  primaryLg: cn(BUTTON, "h-12 px-6 text-base bg-brand text-white hover:bg-brand-hover"),
};

export type ButtonVariant = keyof typeof buttonStyles;

export function ButtonLink({ href, variant = "secondary", children, ...rest }: { href: string; variant?: ButtonVariant; children: ReactNode; download?: boolean; prefetch?: boolean }) {
  return (
    <Link href={href} className={buttonStyles[variant]} {...rest}>
      {children}
    </Link>
  );
}

// ── Filters & pagination (plain GET forms: shareable URLs, no client JS) ────

/**
 * Filters for a list. On phones only the first field (search) shows; the
 * others fold behind a "Filters" toggle so results are on the first screen.
 * CSS only (:has on an unnamed checkbox, never submitted): stays a server
 * component and works without JavaScript.
 */
export function FilterBar({ children, action }: { children: ReactNode; action: string }) {
  return (
    <form action={action} method="get" className="filter-bar flex flex-wrap items-end gap-3 border-b border-line-soft px-4 py-4 md:px-6">
      <input type="checkbox" id={`filters-${action.replace(/\W+/g, "-")}`} className="filter-toggle peer sr-only" />
      {children}
      <label
        htmlFor={`filters-${action.replace(/\W+/g, "-")}`}
        className={cn(buttonStyles.ghost, "cursor-pointer md:hidden")}
      >
        More filters
      </label>
      <button type="submit" className={buttonStyles.secondary}>
        Apply filters
      </button>
      <Link href={action} className={buttonStyles.ghost}>
        Clear
      </Link>
    </form>
  );
}

export function FilterField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="filter-field flex min-w-[9.5rem] flex-col gap-1.5 text-xs font-medium text-muted">
      {label}
      {children}
    </label>
  );
}

export const filterInput =
  "h-10 rounded-sm border border-line-strong bg-surface px-3 text-sm text-ink outline-none focus:border-ink focus:shadow-[inset_0_0_0_1px_var(--color-ink)]";

export function Pagination({ page, pages, total, href }: { page: number; pages: number; total: number; href: (page: number) => string }) {
  if (pages <= 1) return <p className="px-6 py-3 text-xs text-muted">{total} result{total === 1 ? "" : "s"}</p>;
  return (
    <nav className="flex items-center justify-between gap-3 px-6 py-3 text-sm" aria-label="Pagination">
      <span className="text-xs text-muted">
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
