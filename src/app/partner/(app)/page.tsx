import type { Metadata } from "next";
import Link from "next/link";
import { WalletTickets } from "@/components/app/BalanceTicket";
import { SpendChart } from "@/components/app/SpendChart";
import { BOOKING_STATUS, ButtonLink, EmptyState, PageHeader, Panel, StatusBadge, Table, Td, Th } from "@/components/app/ui";
import { formatDateOnly } from "@/server/availability";
import { bookingCounts, listBookings, upcomingStays } from "@/server/bookings";
import { requirePartner } from "@/server/auth/session";
import { getWallets, monthlySpend } from "@/server/ledger";
import { visibleWallets } from "@/server/wallets";
import { CURRENCIES, formatMoney } from "@/server/money";

export const metadata: Metadata = { title: "Overview" };

export default async function PartnerOverview({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const actor = await requirePartner();
  const partnerId = actor.partnerId!;
  const [{ welcome }, wallets, counts, upcoming, recent, spend] = await Promise.all([
    searchParams,
    getWallets(partnerId),
    bookingCounts(partnerId),
    upcomingStays(partnerId, 14),
    listBookings({ partnerId, pageSize: 6 }),
    Promise.all(CURRENCIES.map(async (c) => [c, await monthlySpend(partnerId, c, 6)] as const)).then((rows) => new Map(rows)),
  ]);
  const shownWallets = visibleWallets(wallets);
  const firstName = actor.name.split(" ")[0];

  return (
    <>
      <PageHeader
        title={welcome ? `Welcome, ${firstName}` : `Hello, ${firstName}`}
        description={welcome ? "Your account is active. Ask Marwen Travel to record your first deposit, then book from the catalogue." : undefined}
        actions={<ButtonLink href="/partner/catalog" variant="primary">New reservation</ButtonLink>}
      />

      <WalletTickets wallets={wallets} />

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <CountLink href="/partner/bookings?status=PENDING" label="Awaiting decision" value={counts.PENDING} />
        <CountLink href="/partner/bookings?status=APPROVED" label="Confirmed" value={counts.APPROVED} />
        <CountLink href="/partner/bookings?status=REJECTED" label="Not confirmed" value={counts.REJECTED} />
        <CountLink href="/partner/bookings?status=CANCELLED" label="Cancelled" value={counts.CANCELLED} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel title="Check-ins in the next 14 days" flush>
          {upcoming.length === 0 ? (
            <EmptyState title="No confirmed check-ins in the next two weeks" />
          ) : (
            <ul className="divide-y divide-line">
              {upcoming.map((b) => (
                <li key={b.id}>
                  <Link href={`/partner/bookings/${b.reference}`} className="flex items-center gap-4 px-5 py-3 hover:bg-ink/[0.02]">
                    <DateBlock date={b.startDate} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{b.leadGuestName}</p>
                      <p className="truncate text-xs text-muted">
                        {b.productName}
                        {b.nights === 0 ? ", day use" : b.nights ? `, ${b.nights} night${b.nights > 1 ? "s" : ""}` : ""}
                      </p>
                    </div>
                    <span className="text-xs text-faint">{b.voucher?.code}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Confirmed spend, last 6 months">
          <div className="space-y-6">
            {shownWallets.map((w) => (
              <div key={w.currency}>
                {shownWallets.length > 1 && <p className="mb-2 text-sm font-medium text-ink">{w.currency}</p>}
                <SpendChart data={spend.get(w.currency) ?? []} currency={w.currency} />
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Panel title="Latest reservations" className="mt-6" flush actions={<Link href="/partner/bookings" className="text-sm text-muted hover:text-ink">All reservations</Link>}>
        {recent.rows.length === 0 ? (
          <EmptyState title="No reservations yet" action={<ButtonLink href="/partner/catalog" variant="primary">Browse hotels and excursiences</ButtonLink>}>
            Requests you send appear here with their status, price and voucher.
          </EmptyState>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Reference</Th>
                <Th>Guest</Th>
                <Th>Service</Th>
                <Th>Date</Th>
                <Th>Status</Th>
                <Th align="right">Amount</Th>
              </tr>
            </thead>
            <tbody>
              {recent.rows.map((b) => (
                <tr key={b.id} className="hover:bg-ink/[0.02]">
                  <Td>
                    <Link href={`/partner/bookings/${b.reference}`} className="font-medium underline-offset-4 hover:underline">
                      {b.reference}
                    </Link>
                  </Td>
                  <Td>{b.leadGuestName}</Td>
                  <Td className="max-w-[16rem] truncate">{b.productName}</Td>
                  <Td className="tabular-nums">{formatDateOnly(b.startDate)}</Td>
                  <Td>
                    <StatusBadge map={BOOKING_STATUS} status={b.status} />
                  </Td>
                  <Td align="right">{formatMoney(b.finalCents ?? b.quotedCents, b.currency)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
    </>
  );
}

function CountLink({ href, label, value }: { href: string; label: string; value: number }) {
  return (
    <Link href={href} className="rounded-md border border-line bg-surface px-4 py-3.5 transition-colors hover:border-ink/25">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-0.5 text-xl font-semibold tabular-nums">{value}</p>
    </Link>
  );
}

function DateBlock({ date }: { date: Date }) {
  const day = date.getUTCDate();
  const month = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" }).format(date);
  return (
    <span className="flex w-11 shrink-0 flex-col items-center rounded-sm border border-line py-1 leading-none">
      <span className="text-[0.65rem] text-faint">{month}</span>
      <span className="mt-0.5 text-base font-semibold tabular-nums">{day}</span>
    </span>
  );
}
