import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { formatDateOnly } from "@/server/availability";
import { upcomingStays } from "@/server/bookings";
import { formatMoney } from "@/server/money";

/** Partner operations at a glance: what needs a decision, what money is held, who arrives soon. */
export async function PartnerOps() {
  const [pendingReservations, pendingApplications, ledger, held, arrivals] = await Promise.all([
    prisma.partnerBooking.count({ where: { status: "PENDING" } }),
    prisma.partnerApplication.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.ledgerEntry.aggregate({ _sum: { amountCents: true } }),
    prisma.partnerBooking.aggregate({ where: { status: "PENDING" }, _sum: { quotedCents: true } }),
    upcomingStays(undefined, 7),
  ]);

  const tiles: [string, string, string][] = [
    ["/admin/reservations", "Reservations awaiting a decision", String(pendingReservations)],
    ["/admin/partners/applications", "Applications to review", String(pendingApplications)],
    ["/admin/partners", "Partner balances", formatMoney(ledger._sum.amountCents ?? 0)],
    ["/admin/reservations", "Held for pending requests", formatMoney(held._sum.quotedCents ?? 0)],
  ];

  return (
    <section className="mt-8" aria-label="Partner operations">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map(([href, label, value]) => (
          <Link key={label} href={href} className="rounded-md border border-line bg-surface px-5 py-4 transition-colors hover:border-ink">
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
          </Link>
        ))}
      </div>
      <div className="mt-3 rounded-md border border-line bg-surface">
        <p className="border-b border-line-soft px-5 py-3 text-sm font-semibold">Confirmed arrivals in the next 7 days</p>
        {arrivals.length === 0 ? (
          <p className="px-5 py-4 text-sm text-muted">No confirmed arrival this week.</p>
        ) : (
          <ul className="divide-y divide-line-soft">
            {arrivals.map((b) => (
              <li key={b.id}>
                <Link href={`/admin/reservations/${b.reference}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-sm hover:bg-soft">
                  <span className="w-24 tabular-nums font-semibold">{formatDateOnly(b.startDate)}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {b.leadGuestName} · {b.productName}
                  </span>
                  <span className="text-muted">{b.partner.companyName}</span>
                  <span className="tabular-nums text-muted">{b.voucher?.code}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
