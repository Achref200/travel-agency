import type { Metadata } from "next";
import Link from "next/link";
import type { BookingStatus, ProductType } from "@prisma/client";
import {
  BOOKING_STATUS,
  ButtonLink,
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
import { formatDateOnly, parseDateOnly } from "@/server/availability";
import { BOOKING_SORTS, listBookings, type BookingSort } from "@/server/bookings";
import { requirePartner } from "@/server/auth/session";
import { formatMoney } from "@/server/money";

export const metadata: Metadata = { title: "Reservations" };

type Search = { status?: string; type?: string; q?: string; from?: string; to?: string; sort?: string; page?: string };

const STATUSES = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"] as const;

export default async function PartnerBookingsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const actor = await requirePartner();
  const sp = await searchParams;
  const status = STATUSES.find((s) => s === sp.status) as BookingStatus | undefined;
  const productType = (["HOTEL", "TOUR", "TRANSFER"] as const).find((t) => t === sp.type) as ProductType | undefined;
  const sort = (sp.sort && sp.sort in BOOKING_SORTS ? sp.sort : "newest") as BookingSort;

  const result = await listBookings({
    partnerId: actor.partnerId!,
    status,
    productType,
    q: sp.q,
    from: parseDateOnly(sp.from),
    to: parseDateOnly(sp.to),
    sort,
    page: Number(sp.page) || 1,
  });

  return (
    <>
      <PageHeader title="Reservations" description="Every request you sent, with its status, price and voucher." actions={<ButtonLink href="/partner/catalog" variant="primary">New reservation</ButtonLink>} />

      <Panel flush>
        <FilterBar action="/partner/bookings">
          <FilterField label="Search">
            <input name="q" defaultValue={sp.q} placeholder="Reference, guest, hotel" className={`${filterInput} w-56`} />
          </FilterField>
          <FilterField label="Status">
            <select name="status" defaultValue={status ?? ""} className={filterInput}>
              <option value="">All</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{BOOKING_STATUS[s].label}</option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Type">
            <select name="type" defaultValue={productType ?? ""} className={filterInput}>
              <option value="">All services</option>
              <option value="HOTEL">Hotels</option>
              <option value="TOUR">Excursions</option>
              <option value="TRANSFER">Transfers</option>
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
              <option value="newest">Newest request</option>
              <option value="oldest">Oldest request</option>
              <option value="checkin_asc">Check-in, soonest</option>
              <option value="checkin_desc">Check-in, latest</option>
              <option value="amount_desc">Amount, highest</option>
            </select>
          </FilterField>
        </FilterBar>

        {result.rows.length === 0 ? (
          <EmptyState title={status || sp.q || productType ? "No reservation matches these filters" : "No reservations yet"}>
            {status || sp.q || productType ? "Clear the filters to see everything." : "Book a hotel or an excursion for a client to get started."}
          </EmptyState>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Reference</Th>
                <Th>Lead guest</Th>
                <Th>Service</Th>
                <Th>Check-in</Th>
                <Th>Status</Th>
                <Th>Voucher</Th>
                <Th align="right">Amount</Th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((b) => (
                <tr key={b.id} className="hover:bg-soft">
                  <Td>
                    <Link href={`/partner/bookings/${b.reference}`} className="font-semibold underline-offset-4 hover:underline">
                      {b.reference}
                    </Link>
                  </Td>
                  <Td>{b.leadGuestName}</Td>
                  <Td className="max-w-[15rem]">
                    <span className="block truncate">{b.productName}</span>
                    <span className="text-xs text-muted">{b.productType === "HOTEL"
                      ? `${b.nights === 0 ? "Day use" : `${b.nights} night${(b.nights ?? 0) > 1 ? "s" : ""}`}, ${b.rooms} room${b.rooms > 1 ? "s" : ""}`
                      : b.productType === "TRANSFER"
                        ? `Transfer${b.pickupTime ? ` · pick-up ${b.pickupTime}` : ""}${b.returnDate ? " · return" : ""}`
                        : "Excursion"}</span>
                  </Td>
                  <Td className="tabular-nums">{formatDateOnly(b.startDate)}</Td>
                  <Td>
                    <StatusBadge map={BOOKING_STATUS} status={b.status} />
                  </Td>
                  <Td className="text-xs tabular-nums text-muted">{b.voucher?.code ?? "—"}</Td>
                  <Td align="right">{formatMoney(b.finalCents ?? b.quotedCents, b.currency)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <Pagination page={result.page} pages={result.pages} total={result.total} href={(p) => withParams("/partner/bookings", sp, { page: p })} />
      </Panel>
    </>
  );
}
