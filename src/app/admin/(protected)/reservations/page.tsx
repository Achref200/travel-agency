import type { Metadata } from "next";
import Link from "next/link";
import type { BookingStatus, ProductType } from "@prisma/client";
import { Eye } from "lucide-react";
import { prisma } from "@/lib/prisma";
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
import { ReservationQuickView } from "@/components/admin/ReservationQuickView";
import { cn } from "@/lib/utils";
import { formatDateOnly, parseDateOnly } from "@/server/availability";
import { BOOKING_SORTS, bookingCounts, listBookings, type BookingSort } from "@/server/bookings";
import { can } from "@/server/auth/permissions";
import { requireBackOffice } from "@/server/auth/session";
import { formatMoney, parseAmountToCents } from "@/server/money";
import { ago, toQuickReservations } from "../_quick";

export const metadata: Metadata = { title: "Reservations" };

type Search = {
  status?: string;
  type?: string;
  partner?: string;
  q?: string;
  from?: string;
  to?: string;
  requestedFrom?: string;
  requestedTo?: string;
  min?: string;
  max?: string;
  sort?: string;
  page?: string;
};
const STATUSES = ["PENDING", "APPROVED", "REJECTED", "CANCELLED"] as const;
const TYPES = { HOTEL: "Hotels", TOUR: "Excursions", TRANSFER: "Transfers" } as const;

export default async function AdminReservationsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const actor = await requireBackOffice();
  const sp = await searchParams;
  // Default view is the work queue: what is waiting for a decision, oldest first.
  const status = sp.status === "ALL" ? undefined : ((STATUSES.find((s) => s === (sp.status ?? "PENDING")) ?? "PENDING") as BookingStatus);
  const productType = (Object.keys(TYPES) as ProductType[]).find((t) => t === sp.type);
  const sort = (sp.sort && sp.sort in BOOKING_SORTS ? sp.sort : status === "PENDING" ? "oldest" : "newest") as BookingSort;
  const minCents = sp.min ? parseAmountToCents(sp.min) : null;
  const maxCents = sp.max ? parseAmountToCents(sp.max) : null;

  const [result, counts, partners] = await Promise.all([
    listBookings({
      status,
      productType,
      partnerId: sp.partner || undefined,
      q: sp.q,
      from: parseDateOnly(sp.from),
      to: parseDateOnly(sp.to),
      requestedFrom: parseDateOnly(sp.requestedFrom),
      requestedTo: parseDateOnly(sp.requestedTo),
      minCents,
      maxCents,
      sort,
      page: Number(sp.page) || 1,
    }),
    bookingCounts(),
    prisma.partner.findMany({ select: { id: true, companyName: true, code: true }, orderBy: { companyName: "asc" } }),
  ]);
  const quick = await toQuickReservations(result.rows);
  const canDecide = can(actor, "bookings.decide");
  const filtered = Boolean(sp.q || sp.partner || productType || sp.from || sp.to || sp.requestedFrom || sp.requestedTo || sp.min || sp.max);

  const tabs: [string, string, number | null][] = [
    ["PENDING", "Awaiting decision", counts.PENDING],
    ["APPROVED", "Confirmed", counts.APPROVED],
    ["REJECTED", "Not confirmed", counts.REJECTED],
    ["CANCELLED", "Cancelled", counts.CANCELLED],
    ["ALL", "All", null],
  ];
  const current = status ?? "ALL";

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader title="Reservations" description="Review a request without leaving the list: Review opens it in a side panel." />

      <nav className="rail-track mb-6 flex gap-x-6 overflow-x-auto whitespace-nowrap shadow-[inset_0_-1px_0_var(--color-line)]" aria-label="Status">
        {tabs.map(([key, label, n]) => (
          <Link
            key={key}
            href={withParams("/admin/reservations", { ...sp, page: undefined }, { status: key })}
            aria-current={current === key ? "page" : undefined}
            className={cn("shrink-0 border-b-2 pb-3 text-sm font-semibold", current === key ? "border-ink text-ink" : "border-transparent text-muted hover:text-ink")}
          >
            {label} {n !== null && <span className="font-normal text-muted">{n}</span>}
          </Link>
        ))}
      </nav>

      <Panel flush>
        <FilterBar action="/admin/reservations">
          <input type="hidden" name="status" value={current} />
          <FilterField label="Search">
            <input name="q" defaultValue={sp.q} placeholder="Reference, guest, hotel, partner code" className={`${filterInput} w-64`} />
          </FilterField>
          <FilterField label="Partner">
            <select name="partner" defaultValue={sp.partner ?? ""} className={`${filterInput} max-w-56`}>
              <option value="">All partners</option>
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.companyName} ({p.code})
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Type">
            <select name="type" defaultValue={productType ?? ""} className={filterInput}>
              <option value="">All services</option>
              {Object.entries(TYPES).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Service date from">
            <input type="date" name="from" defaultValue={sp.from} className={filterInput} />
          </FilterField>
          <FilterField label="to">
            <input type="date" name="to" defaultValue={sp.to} className={filterInput} />
          </FilterField>
          <FilterField label="Requested from">
            <input type="date" name="requestedFrom" defaultValue={sp.requestedFrom} className={filterInput} />
          </FilterField>
          <FilterField label="to">
            <input type="date" name="requestedTo" defaultValue={sp.requestedTo} className={filterInput} />
          </FilterField>
          <FilterField label="Amount min">
            <input name="min" inputMode="decimal" defaultValue={sp.min} className={`${filterInput} w-24`} />
          </FilterField>
          <FilterField label="max">
            <input name="max" inputMode="decimal" defaultValue={sp.max} className={`${filterInput} w-24`} />
          </FilterField>
          <FilterField label="Sort by">
            <select name="sort" defaultValue={sort} className={filterInput}>
              <option value="oldest">Oldest request</option>
              <option value="newest">Newest request</option>
              <option value="checkin_asc">Service date, soonest</option>
              <option value="checkin_desc">Service date, latest</option>
              <option value="amount_desc">Amount, highest</option>
            </select>
          </FilterField>
        </FilterBar>

        {result.rows.length === 0 ? (
          <EmptyState title={filtered ? "No reservation matches these filters" : current === "PENDING" ? "Nothing is waiting for a decision" : "No reservation here yet"}>
            {filtered ? "Clear the filters to see everything." : undefined}
          </EmptyState>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Reference</Th>
                <Th>Partner</Th>
                <Th>Guest and service</Th>
                <Th>Service date</Th>
                <Th>Status</Th>
                <Th align="right">Amount</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {result.rows.map((b) => (
                <tr key={b.id} className="hover:bg-soft">
                  <Td>
                    <Link href={`/admin/reservations/${b.reference}`} className="font-semibold underline-offset-4 hover:underline">
                      {b.reference}
                    </Link>
                    <span className="block text-xs text-muted">{ago(b.createdAt)}</span>
                  </Td>
                  <Td>
                    <Link href={`/admin/partners/${b.partnerId}`} className="underline-offset-4 hover:underline">
                      {b.partner.companyName}
                    </Link>
                    <span className="block text-xs text-muted">{b.partner.code}</span>
                  </Td>
                  <Td className="max-w-[16rem]">
                    <span className="block truncate font-medium">{b.leadGuestName}</span>
                    <span className="block truncate text-xs text-muted">
                      {b.productName.trim()}
                      {b.nights === 0 ? " · day use" : b.nights ? ` · ${b.nights} night${b.nights > 1 ? "s" : ""}` : ""}
                    </span>
                  </Td>
                  <Td className="whitespace-nowrap tabular-nums">{formatDateOnly(b.startDate)}</Td>
                  <Td>
                    <StatusBadge map={BOOKING_STATUS} status={b.status} />
                  </Td>
                  <Td align="right" className="font-medium">
                    {formatMoney(b.finalCents ?? b.quotedCents, b.currency)}
                  </Td>
                  <Td align="right">
                    <ReservationQuickView
                      r={quick.get(b.reference)!}
                      canDecide={canDecide}
                      trigger={
                        <button
                          type="button"
                          className={cn(
                            "inline-flex h-8 items-center gap-1.5 rounded-sm px-3 text-sm font-medium",
                            b.status === "PENDING" ? "bg-brand text-white hover:bg-brand-hover" : "border border-line hover:bg-surface",
                          )}
                        >
                          <Eye className="size-4" aria-hidden /> {b.status === "PENDING" ? "Review" : "View"}
                        </button>
                      }
                    />
                  </Td>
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
