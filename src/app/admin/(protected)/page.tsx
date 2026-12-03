import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, CheckCircle2, CircleAlert, Eye } from "lucide-react";
import { BarChart } from "@/components/app/BarChart";
import { Kpi } from "@/components/app/Kpi";
import { BOOKING_STATUS, EmptyState, PageHeader, Panel, StatusBadge } from "@/components/app/ui";
import { ReservationQuickView } from "@/components/admin/ReservationQuickView";
import { cn } from "@/lib/utils";
import { diagnostics, kpis, PERIODS, recentActivity, topPartners, topProducts, weeklyRevenue, type PeriodKey } from "@/server/analytics";
import { formatDateOnly } from "@/server/availability";
import { listBookings, upcomingStays } from "@/server/bookings";
import { can } from "@/server/auth/permissions";
import { requireBackOffice } from "@/server/auth/session";
import { CURRENCIES, DEFAULT_CURRENCY, formatMoney } from "@/server/money";
import { ago, toQuickReservations } from "./_quick";

export const metadata: Metadata = { title: "Dashboard" };

const PERIOD_LABELS: Record<PeriodKey, string> = { "7d": "7 days", "30d": "30 days", "90d": "90 days", "365d": "12 months" };
const ACTIVITY: Record<string, string> = {
  "booking.requested": "requested a reservation",
  "booking.approved": "confirmed a reservation",
  "booking.rejected": "declined a reservation",
  "booking.cancelled": "cancelled a reservation",
  "voucher.redeemed": "marked a voucher as used",
  "voucher.reuse_attempt": "presented a used voucher",
  "voucher.forged_scan": "scanned a forged voucher",
  "ledger.deposit": "recorded a deposit",
  "ledger.withdrawal": "recorded a withdrawal",
  "ledger.adjustment": "recorded an adjustment",
  "ledger.reversed": "reversed an entry",
  "application.email_verified": "confirmed an application email",
  "application.approved": "approved a partner",
  "application.rejected": "rejected an application",
  "auth.login": "signed in",
  "auth.login_failed": "failed to sign in",
  "team.invited": "invited a team member",
  "team.invite_resent": "resent a team invitation",
  "team.suspended": "suspended a team member",
  "team.reactivated": "reactivated a team member",
  "team.role_changed": "changed a team member's role",
  "application.submitted": "submitted a partner application",
  "application.duplicate_pending": "applied again while under review",
  "application.duplicate_account": "applied with an existing account's email",
  "auth.set_password": "activated their account",
  "auth.reset_password": "reset their password",
  "auth.reset_requested": "asked for a password reset",
  "auth.password_changed": "changed their password",
  "auth.session_revoked": "signed out a device",
  "partner.updated": "edited a partner",
  "partner.profile_updated": "updated their profile",
  "partner.suspended": "suspended a partner",
  "partner.reactivated": "reactivated a partner",
  "partner.activation_resent": "resent a partner invitation",
  "settings.window_days": "changed the booking window",
  "settings.blackout_added": "added a closed period",
  "settings.blackout_removed": "removed a closed period",
};

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ period?: string; denied?: string; currency?: string }> }) {
  const actor = await requireBackOffice();
  const sp = await searchParams;
  const period = (sp.period && sp.period in PERIODS ? sp.period : "30d") as PeriodKey;
  const days = PERIODS[period];
  // Money figures are shown for one currency at a time; USD and EUR never add up.
  const currency = CURRENCIES.find((c) => c === sp.currency) ?? DEFAULT_CURRENCY;
  const money = (cents: number) => formatMoney(cents, currency);

  const [{ current: k, previous: p }, weeks, partners, products, activity, checks, queue, arrivals] = await Promise.all([
    kpis(actor, days, currency),
    weeklyRevenue(actor, currency, 12),
    topPartners(actor, days, currency),
    topProducts(actor, days, currency),
    recentActivity(actor, 12),
    diagnostics(actor),
    listBookings({ status: "PENDING", sort: "oldest", pageSize: 6 }),
    upcomingStays(undefined, 7),
  ]);
  const quick = await toQuickReservations(queue.rows);
  const canDecide = can(actor, "bookings.decide");
  const issues = checks.filter((c) => c.level !== "ok");
  const hours = (h: number | null) => (h == null ? "—" : h < 1 ? `${Math.round(h * 60)} min` : `${h.toFixed(1)} h`);

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title={`Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 18 ? "afternoon" : "evening"}, ${actor.name.split(" ")[0]}`}
        description={queue.total ? `${queue.total} reservation request${queue.total > 1 ? "s" : ""} waiting for a decision.` : "No reservation is waiting for a decision."}
        actions={
          <div className="flex flex-wrap gap-2">
          <nav className="flex rounded-full border border-line bg-surface p-1" aria-label="Currency">
            {CURRENCIES.map((c) => (
              <Link
                key={c}
                href={`/admin?period=${period}&currency=${c}`}
                aria-current={currency === c ? "page" : undefined}
                className={cn("rounded-full px-3 py-1.5 text-sm font-medium", currency === c ? "bg-brand text-white" : "text-muted hover:text-ink")}
              >
                {c}
              </Link>
            ))}
          </nav>
          <nav className="flex rounded-full border border-line bg-surface p-1" aria-label="Period">
            {(Object.keys(PERIODS) as PeriodKey[]).map((key) => (
              <Link
                key={key}
                href={`/admin?period=${key}&currency=${currency}`}
                aria-current={period === key ? "page" : undefined}
                className={cn("rounded-full px-3 py-1.5 text-sm font-medium", period === key ? "bg-brand text-white" : "text-muted hover:text-ink")}
              >
                {PERIOD_LABELS[key]}
              </Link>
            ))}
          </nav>
          </div>
        }
      />

      {sp.denied && (
        <p role="alert" className="mb-6 rounded-md border border-line bg-soft px-5 py-4 text-sm">
          That screen is reserved for administrators. Ask an admin if you need it.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        <Kpi featured label="Confirmed revenue" value={money(k.confirmedCents - k.refundedCents)} current={k.confirmedCents - k.refundedCents} previous={p.confirmedCents - p.refundedCents} />
        <Kpi label="Reservations requested" value={String(k.requested)} current={k.requested} previous={p.requested} />
        <Kpi
          label="Approval rate"
          value={k.approvalRate == null ? "—" : `${Math.round(k.approvalRate * 100)}%`}
          current={k.approvalRate}
          previous={p.approvalRate}
          hint={`${k.confirmed} confirmed, ${k.declined} declined`}
        />
        <Kpi label="Average decision time" value={hours(k.avgDecisionHours)} current={k.avgDecisionHours} previous={p.avgDecisionHours} goodWhen="down" />
        <Kpi label="Deposits received" value={money(k.depositsCents)} current={k.depositsCents} previous={p.depositsCents} hint={`${k.activePartners} active partner${k.activePartners === 1 ? "" : "s"}`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel
          title="Waiting for a decision"
          flush
          actions={
            <Link href="/admin/reservations?status=PENDING" className="text-sm font-medium text-ink underline-offset-4 hover:underline">
              All requests
            </Link>
          }
        >
          {queue.rows.length === 0 ? (
            <EmptyState title="Nothing to decide">New requests appear here with their partner and dates.</EmptyState>
          ) : (
            <ul className="divide-y divide-line-soft">
              {queue.rows.map((b) => (
                <li key={b.id} className="flex items-center gap-4 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {b.productName.trim()} <span className="font-normal text-muted">· {b.leadGuestName}</span>
                    </p>
                    <p className="truncate text-xs text-muted">
                      {b.reference} · {b.partner.companyName} · {formatDateOnly(b.startDate)} · requested {ago(b.createdAt)}
                    </p>
                  </div>
                  <span className="hidden text-sm font-semibold tabular-nums sm:block">{formatMoney(b.quotedCents, b.currency)}</span>
                  <ReservationQuickView
                    r={quick.get(b.reference)!}
                    canDecide={canDecide}
                    trigger={
                      <button type="button" className="inline-flex h-9 items-center gap-1.5 rounded-sm bg-brand px-3 text-sm font-medium text-white hover:bg-brand-hover">
                        <Eye className="size-4" aria-hidden /> Review
                      </button>
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={issues.length ? `Needs attention (${issues.length})` : "All systems normal"} flush>
          <ul className="divide-y divide-line-soft">
            {checks.map((c) => {
              const Icon = c.level === "ok" ? CheckCircle2 : c.level === "warn" ? AlertTriangle : CircleAlert;
              const body = (
                <>
                  <Icon className={cn("mt-0.5 size-4 shrink-0", c.level === "ok" ? "text-success" : c.level === "warn" ? "text-gold-deep" : "text-danger")} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{c.title}</span>
                    <span className="block text-xs text-muted">{c.detail}</span>
                  </span>
                  {c.href && <ArrowUpRight className="size-4 shrink-0 text-muted" aria-hidden />}
                </>
              );
              return (
                <li key={c.id}>
                  {c.href ? (
                    <Link href={c.href} className="flex gap-3 px-5 py-3 hover:bg-soft">
                      {body}
                    </Link>
                  ) : (
                    <div className="flex gap-3 px-5 py-3">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel title="Net confirmed revenue per week">
          <BarChart
            label="Net confirmed revenue per week, last 12 weeks"
            data={weeks.map((w) => ({ label: new Date(`${w.week}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }), value: w.cents }))}
            format={(v) => money(v).replace(/\.00$/, "")}
          />
        </Panel>
        <Panel title={`Top partners · ${PERIOD_LABELS[period]}`} flush>
          {partners.length === 0 ? (
            <EmptyState title="No confirmed spend in this period" />
          ) : (
            <ol className="divide-y divide-line-soft">
              {partners.map((t, i) => (
                <li key={t.id}>
                  <Link href={`/admin/partners/${t.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-soft">
                    <span className="w-5 text-sm font-semibold tabular-nums text-muted">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">
                      {t.companyName} <span className="font-normal text-muted">{t.code}</span>
                    </span>
                    <span className="text-sm font-semibold tabular-nums">{money(t.cents)}</span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Panel title="Arrivals in the next 7 days" flush>
          {arrivals.length === 0 ? (
            <EmptyState title="No confirmed arrival this week" />
          ) : (
            <ul className="divide-y divide-line-soft">
              {arrivals.map((b) => (
                <li key={b.id}>
                  <Link href={`/admin/reservations/${b.reference}`} className="block px-5 py-3 hover:bg-soft">
                    <span className="block truncate text-sm font-medium">
                      {formatDateOnly(b.startDate)} · {b.leadGuestName}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {b.productName.trim()} · {b.partner.companyName} · {b.voucher?.code}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={`Most booked · ${PERIOD_LABELS[period]}`} flush>
          {products.length === 0 ? (
            <EmptyState title="No confirmed reservation in this period" />
          ) : (
            <ul className="divide-y divide-line-soft">
              {products.map((t) => (
                <li key={t.name} className="flex items-center gap-3 px-5 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{t.name}</span>
                    <span className="block text-xs text-muted">
                      {t.count} reservation{t.count > 1 ? "s" : ""}
                    </span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums">{money(t.cents)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Latest activity" flush actions={can(actor, "audit.read") ? <Link href="/admin/audit" className="text-sm font-medium underline-offset-4 hover:underline">Audit log</Link> : undefined}>
          <ul className="divide-y divide-line-soft">
            {activity.map((a) => (
              <li key={a.id} className="px-5 py-2.5 text-sm">
                <span className={cn("font-medium", (a.action === "voucher.forged_scan" || a.action === "auth.login_failed") && "text-danger")}>{a.actorName ?? "A visitor"}</span>{" "}
                <span className="text-body">{ACTIVITY[a.action] ?? a.action}</span>
                <span className="block text-xs text-muted">{ago(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <p className="mt-8 text-xs text-muted">
        Figures come from the ledger and reservations, the same records partners see on their statements. Status of a reservation:{" "}
        <StatusBadge map={BOOKING_STATUS} status="PENDING" /> → <StatusBadge map={BOOKING_STATUS} status="APPROVED" />.
      </p>
    </div>
  );
}
