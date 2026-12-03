import type { Metadata } from "next";
import Link from "next/link";
import type { LedgerType } from "@prisma/client";
import { Download } from "lucide-react";
import { WalletTickets } from "@/components/app/BalanceTicket";
import { Amount, ButtonLink, EmptyState, FilterBar, FilterField, filterInput, PageHeader, Panel, Table, Td, Th } from "@/components/app/ui";
import { parseDateOnly } from "@/server/availability";
import { requirePartner } from "@/server/auth/session";
import { getStatement, getWallets, LEDGER_LABELS } from "@/server/ledger";
import { CURRENCIES, formatMoney } from "@/server/money";

export const metadata: Metadata = { title: "Statement" };

const TYPES = Object.keys(LEDGER_LABELS) as LedgerType[];
const when = (d: Date) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(d);

function statementFilter(sp: { from?: string; to?: string; type?: string; currency?: string }) {
  const to = parseDateOnly(sp.to);
  return {
    from: parseDateOnly(sp.from) ?? undefined,
    // Inclusive end date: everything before the next midnight.
    to: to ? new Date(to.getTime() + 86_399_999) : undefined,
    type: TYPES.find((t) => t === sp.type),
    currency: CURRENCIES.find((c) => c === sp.currency),
  };
}

export default async function StatementPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; type?: string; currency?: string }> }) {
  const actor = await requirePartner();
  const sp = await searchParams;
  const [wallets, rows] = await Promise.all([getWallets(actor.partnerId!), getStatement(actor.partnerId!, statementFilter(sp))]);
  const exportHref = `/partner/statement/export?${new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][])}`;

  return (
    <>
      <PageHeader
        title="Statement"
        description="Every movement on your account. Both you and Marwen Travel see exactly these lines."
        actions={
          <ButtonLink href={exportHref} prefetch={false}>
            <Download className="size-4" aria-hidden /> Export CSV
          </ButtonLink>
        }
      />
      <WalletTickets wallets={wallets} />

      <Panel flush className="mt-6">
        <FilterBar action="/partner/statement">
          <FilterField label="From">
            <input type="date" name="from" defaultValue={sp.from} className={filterInput} />
          </FilterField>
          <FilterField label="To">
            <input type="date" name="to" defaultValue={sp.to} className={filterInput} />
          </FilterField>
          <FilterField label="Currency">
            <select name="currency" defaultValue={sp.currency ?? ""} className={filterInput}>
              <option value="">All wallets</option>
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Type">
            <select name="type" defaultValue={sp.type ?? ""} className={filterInput}>
              <option value="">All movements</option>
              {TYPES.map((t) => (
                <option key={t} value={t}>{LEDGER_LABELS[t]}</option>
              ))}
            </select>
          </FilterField>
        </FilterBar>

        {rows.length === 0 ? (
          <EmptyState title="No movement in this period">Deposits you send to Marwen Travel and confirmed reservations appear here.</EmptyState>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Date</Th>
                <Th>Movement</Th>
                <Th>Description</Th>
                <Th align="right">Amount</Th>
                <Th align="right">Balance after</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <Td className="whitespace-nowrap text-muted tabular-nums">{when(r.createdAt)}</Td>
                  <Td className="whitespace-nowrap">{LEDGER_LABELS[r.type]}</Td>
                  <Td className="max-w-[24rem]">
                    <span className="block">{r.description}</span>
                    {(r.bookingReference || r.externalRef) && (
                      <span className="text-xs text-muted">
                        {r.bookingReference ? (
                          <Link href={`/partner/bookings/${r.bookingReference}`} className="underline-offset-4 hover:underline">
                            {r.bookingReference}
                          </Link>
                        ) : (
                          `Ref. ${r.externalRef}`
                        )}
                      </span>
                    )}
                  </Td>
                  <Td align="right">
                    <Amount cents={r.amountCents} formatted={formatMoney(r.amountCents, r.currency)} signed />
                  </Td>
                  <Td align="right" className="font-medium tabular-nums">{formatMoney(r.runningCents, r.currency)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
    </>
  );
}
