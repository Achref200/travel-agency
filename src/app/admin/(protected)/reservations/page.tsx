import type { Metadata } from "next";
import Link from "next/link";
import type { BookingStatus, ProductType } from "@prisma/client";
import {
  BOOKING_STATUS,
  EmptyState,
  FilterBar,
  FilterField,
  filterInput,
  PageHeader,
  Pagination,
  Panel,
  StatusBadge,
  Table,
  Td,
  Th,
  withParams,
} from "@/components/app/ui";
import { cn } from "@/lib/utils";
import { formatDateOnly, parseDateOnly } from "@/server/availability";
import { BOOKING_SORTS, bookingCounts, listBookings, type BookingSort } from "@/server/bookings";
import { requireBackOffice } from "@/server/auth/session";
import { formatMoney } from "@/server/money";

export const metadata: Metadata = { title: "Reservations" };

type Search = { status?: string; type?: string; q?: string; from?: string; to?: string; sort?: string; page?: string };
const STATUSES = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"] as const;

export default async function AdminReservationsPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireBackOffice();
  const sp = await searchParams;
  // Default view is the work queue: what is waiting for a decision.
  const status = sp.status === "ALL" ? undefined : ((STATUSES.find((s) => s === (sp.status ?? "PENDING")) ?? "PENDING") as BookingStatus);
  const productType = (["HOTEL", "TOUR"] as const).find((t) => t === sp.type) as ProductType | undefined;
  const sort = (sp.sort && sp.sort in BOOKING_SORTS ? sp.sort : status === "PENDING" ? "oldest" : "newest") as BookingSort;

  const [result, counts] = await Promise.all([
    listBookings({ status, productType, q: sp.q, from: parseDateOnly(sp.from), to: parseDateOnly(sp.to), sort, page: Number(sp.page) || 1 }),
    bookingCounts(),
  ]);
  const tabs: [string, string, number | null][] = [
    ["PENDING", "Awaiting decision", counts.PENDING],
    ["APPROVED", "Confirmed", counts.APPROVED],
    ["REJECTED", "Not confirmed", counts.REJECTED],
    ["CANCELLED", "Cancelled", counts.CANCELLED],
    ["ALL", "All", null],
  ];
  const current = status ?? "ALL";

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Reservations" description="Partner requests. Oldest waiting requests come first." />

      <nav className="mb-6 flex flex-wrap gap-x-6 gap-y-2 border-b border-line" aria-label="Status">
        {tabs.map(([key, label, n]) => (
          <Link
            key={key}
            href={withParams("/admin/reservations", { q: sp.q, type: sp.type }, { status: key })}
            aria-current={current === key ? "page" : undefined}
            className={cn("-mb-px border-b-2 pb-3 text-sm font-semibold", current === key ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink")}
          >
            {label} {n !== null && <span className="font-normal text-muted">{n}</span>}
          </Link>
        ))}
      </nav>

      <Panel flush>
        <FilterBar action="/admin/reservations">
          <input type="hidden" name="status" value={current} />
          <FilterField label="Search">
            <input name="q" defaultValue={sp.q} placeholder="Reference, guest, hotel, partner" className={`${filterInput} w-64`} />
          </FilterField>
          <FilterField label="Type">
            <select name="type" defaultValue={productType ?? ""} className={filterInput}>
              <option value="">All</option>
              <option value="HOTEL">Hotels</option>
              <option value="TOUR">Experiences</option>
            </select>
          </FilterField>
          <FilterField label="Check-in from">
            <input type="date" name="from" defaultValue={sp.from} className={filterInput} />
          </FilterField>
          <FilterField label="to">
            <input type="date" name="to" defaultValue={sp.to} className={filterInput} />
          </FilterField>
          <FilterField label="Sort by">
            <select name="sort" defaultValue={sort} className={filterInput}>
              <option value="oldest">Oldest request</option>
              <option value="newest">Newest request</option>
              <option value="checkin_asc">Check-in, soonest</option>
              <option value="checkin_desc">Check-in, latest</option>
              <option value="amount_desc">Amount, highest</option>
            </select>
          </FilterField>
        </FilterBar>

        {result.rows.length === 0 ? (
          <EmptyState title={current === "PENDING" ? "Nothing is waiting for a decision" : "No reservation matches"} />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Reference</Th>
                <Th>Partner</Th>
                <Th>Lead guest</Th>
                <Th>Service</Th>
                <Th>Check-in</Th>
                <Th>Status</Th>
                <Th align="right">Amount</Th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((b) => (
                <tr key={b.id} className="hover:bg-soft">
                  <Td>
                    <Link href={`/admin/reservations/${b.reference}`} className="font-semibold underline-offset-4 hover:underline">
                      {b.reference}
                    </Link>
                    <span className="block text-xs text-muted">{new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(b.createdAt)}</span>
                  </Td>
                  <Td>
                    {b.partner.companyName}
                    <span className="block text-xs text-muted">{b.partner.code}</span>
                  </Td>
                  <Td>{b.leadGuestName}</Td>
                  <Td className="max-w-[14rem]">
                    <span className="block truncate">{b.productName}</span>
                    <span className="text-xs text-muted">{b.nights ? `${b.nights} night${b.nights > 1 ? "s" : ""}, ${b.rooms} room${b.rooms > 1 ? "s" : ""}` : "Experience"}</span>
                  </Td>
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
        <Pagination page={result.page} pages={result.pages} total={result.total} href={(p) => withParams("/admin/reservations", { ...sp, status: current }, { page: p })} />
      </Panel>
    </div>
  );
}
