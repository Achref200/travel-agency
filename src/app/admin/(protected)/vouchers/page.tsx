import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink, EmptyState, FilterBar, FilterField, filterInput, PageHeader, Panel, StatusBadge, Table, Td, Th, VOUCHER_STATUS } from "@/components/app/ui";
import { formatDateOnly } from "@/server/availability";
import { requireBackOffice } from "@/server/auth/session";
import { listVouchers } from "@/server/vouchers/vouchers";

export const metadata: Metadata = { title: "Vouchers" };

const STATUSES = ["ISSUED", "REDEEMED", "REVOKED"] as const;
const when = (d: Date) => new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(d);

export default async function VouchersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await requireBackOffice();
  const sp = await searchParams;
  const status = STATUSES.find((s) => s === sp.status);
  const vouchers = await listVouchers({ status, q: sp.q });

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Vouchers"
        description="Scanning a voucher QR with a phone opens the verification page directly. Use “Verify a code” for a code read out or typed."
        actions={<ButtonLink href="/admin/vouchers/verify" variant="primary">Verify a code</ButtonLink>}
      />
      <Panel flush>
        <FilterBar action="/admin/vouchers">
          <FilterField label="Search">
            <input name="q" defaultValue={sp.q} placeholder="Code, reservation, guest" className={`${filterInput} w-60`} />
          </FilterField>
          <FilterField label="Status">
            <select name="status" defaultValue={status ?? ""} className={filterInput}>
              <option value="">All</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{VOUCHER_STATUS[s].label}</option>
              ))}
            </select>
          </FilterField>
        </FilterBar>
        {vouchers.length === 0 ? (
          <EmptyState title="No voucher matches">Vouchers are issued when a reservation is confirmed.</EmptyState>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Code</Th>
                <Th>Guest</Th>
                <Th>Service</Th>
                <Th>Date</Th>
                <Th>Partner</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {vouchers.map((v) => (
                <tr key={v.id} className="hover:bg-soft">
                  <Td>
                    <Link href={`/admin/vouchers/verify?code=${v.code}`} className="font-semibold tabular-nums underline-offset-4 hover:underline">
                      {v.code}
                    </Link>
                    <span className="block text-xs text-muted">issued {when(v.issuedAt)}</span>
                  </Td>
                  <Td>{v.booking.leadGuestName}</Td>
                  <Td className="max-w-[14rem]">
                    <span className="block truncate">{v.booking.productName}</span>
                    <Link href={`/admin/reservations/${v.booking.reference}`} className="text-xs text-muted underline-offset-4 hover:underline">
                      {v.booking.reference}
                    </Link>
                  </Td>
                  <Td className="tabular-nums">{formatDateOnly(v.booking.startDate)}</Td>
                  <Td>{v.booking.partner.companyName}</Td>
                  <Td>
                    <StatusBadge map={VOUCHER_STATUS} status={v.status} />
                    {v.redeemedAt && <span className="block text-xs text-muted">{when(v.redeemedAt)}</span>}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
    </div>
  );
}
