import type { Metadata } from "next";
import Link from "next/link";
import { Badge, ButtonLink, EmptyState, FilterBar, FilterField, filterInput, PageHeader, Panel, Table, Td, Th } from "@/components/app/ui";
import { PartnerRowActions } from "@/components/admin/PartnerRowActions";
import { cn } from "@/lib/utils";
import { can } from "@/server/auth/permissions";
import { requireBackOffice } from "@/server/auth/session";
import { CURRENCIES, DEFAULT_CURRENCY, formatMoney } from "@/server/money";
import { visibleWallets } from "@/server/wallets";
import { getOfferedCurrencies } from "@/server/settings";
import { listPartners, LOW_BALANCE_CENTS, type PartnerListOptions } from "@/server/partners/partners";
import { ago } from "../_quick";

export const metadata: Metadata = { title: "Partners" };

type Search = { q?: string; status?: string; balance?: string; sort?: string };
const pick = <T extends string>(value: string | undefined, allowed: readonly T[]) => allowed.find((a) => a === value);

export default async function PartnersPage({ searchParams }: { searchParams: Promise<Search> }) {
  const actor = await requireBackOffice();
  const sp = await searchParams;
  const options: PartnerListOptions = {
    q: sp.q,
    status: pick(sp.status, ["active", "invited", "suspended"] as const),
    balance: pick(sp.balance, ["low", "empty", "funded"] as const),
    sort: pick(sp.sort, ["name", "balance", "available", "last_seen", "newest"] as const) ?? "newest",
  };
  const [partners, everyone, offered] = await Promise.all([listPartners(actor, options), listPartners(actor), getOfferedCurrencies()]);
  const totals = everyone.reduce(
    (acc, p) => ({
      invited: acc.invited + (p.state === "invited" ? 1 : 0),
      suspended: acc.suspended + (p.state === "suspended" ? 1 : 0),
      low: acc.low + (CURRENCIES.every((c) => p.wallets[c].availableCents < LOW_BALANCE_CENTS) ? 1 : 0),
    }),
    { invited: 0, suspended: 0, low: 0 },
  );
  // Money is summed per currency, never across currencies.
  const perCurrency = (key: "balanceCents" | "heldCents") =>
    CURRENCIES.map((c) => ({ c, cents: everyone.reduce((acc, p) => acc + p.wallets[c][key], 0) }))
      .filter(({ c, cents }) => cents !== 0 || c === DEFAULT_CURRENCY)
      .map(({ c, cents }) => formatMoney(cents, c))
      .join(" · ");
  const canManage = can(actor, "partners.manage");
  const canWriteLedger = can(actor, "ledger.write");
  const filtered = Boolean(sp.q || options.status || options.balance);

  const summary: [string, string, string][] = [
    ["Partners", String(everyone.length), "/admin/partners"],
    ["On balances", perCurrency("balanceCents"), "/admin/partners?sort=balance"],
    ["Held for requests", perCurrency("heldCents"), "/admin/reservations?status=PENDING"],
    ["Invitation pending", String(totals.invited), "/admin/partners?status=invited"],
    ["Under 200 in every wallet", String(totals.low), "/admin/partners?balance=low"],
  ];

  return (
    <div className="mx-auto max-w-7xl">
      <PageHeader
        title="Partners"
        description="Use the … menu on a row to record money, resend an invitation or suspend — without opening the partner."
        actions={<ButtonLink href="/admin/partners/applications" variant="primary">Review applications</ButtonLink>}
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {summary.map(([label, value, href]) => (
          <Link key={label} href={href} className="rounded-md border border-line bg-surface px-4 py-3 transition-colors hover:border-ink">
            <p className="text-xs text-muted">{label}</p>
            <p className="mt-0.5 text-lg font-bold tabular-nums">{value}</p>
          </Link>
        ))}
      </div>

      <Panel flush>
        <FilterBar action="/admin/partners">
          <FilterField label="Search">
            <input name="q" defaultValue={sp.q} placeholder="Company, contact, email, code, city" className={`${filterInput} w-64`} />
          </FilterField>
          <FilterField label="Account">
            <select name="status" defaultValue={options.status ?? ""} className={filterInput}>
              <option value="">All accounts</option>
              <option value="active">Active</option>
              <option value="invited">Invitation pending</option>
              <option value="suspended">Suspended</option>
            </select>
          </FilterField>
          <FilterField label="Available balance">
            <select name="balance" defaultValue={options.balance ?? ""} className={filterInput}>
              <option value="">Any</option>
              <option value="funded">200 or more</option>
              <option value="low">Under 200</option>
              <option value="empty">Nothing available</option>
            </select>
          </FilterField>
          <FilterField label="Sort by">
            <select name="sort" defaultValue={options.sort} className={filterInput}>
              <option value="newest">Newest partner</option>
              <option value="name">Name</option>
              <option value="available">Available balance</option>
              <option value="balance">Total balance</option>
              <option value="last_seen">Last sign-in</option>
            </select>
          </FilterField>
        </FilterBar>

        {partners.length === 0 ? (
          <EmptyState title={filtered ? "No partner matches these filters" : "No partners yet"}>
            {filtered ? "Clear the filters to see everyone." : "Approved applications become partners here."}
          </EmptyState>
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Partner</Th>
                <Th>Contact</Th>
                <Th>Account</Th>
                <Th align="right">Reservations</Th>
                <Th align="right">Balance</Th>
                <Th align="right">Available</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {partners.map((p) => (
                <tr key={p.id} className="hover:bg-soft">
                  <Td>
                    <Link href={`/admin/partners/${p.id}`} className="font-semibold underline-offset-4 hover:underline">
                      {p.companyName}
                    </Link>
                    <span className="block text-xs text-muted">
                      {p.code} · {p.city}, {p.country}
                    </span>
                  </Td>
                  <Td>
                    {p.contactName}
                    <span className="block text-xs text-muted">{p.user.email}</span>
                  </Td>
                  <Td>
                    {p.state === "suspended" ? <Badge tone="red">Suspended</Badge> : p.state === "invited" ? <Badge tone="gold">Invitation pending</Badge> : <Badge tone="green">Active</Badge>}
                    <span className="mt-1 block text-xs text-muted">{p.user.lastLoginAt ? `Seen ${ago(p.user.lastLoginAt)}` : "Never signed in"}</span>
                  </Td>
                  <Td align="right">{p._count.bookings}</Td>
                  <Td align="right">
                    {visibleWallets(p.wallets).map((w) => (
                      <span key={w.currency} className="block tabular-nums">{formatMoney(w.balanceCents, w.currency)}</span>
                    ))}
                  </Td>
                  <Td align="right" className="font-semibold">
                    {visibleWallets(p.wallets).map((w) => (
                      <span key={w.currency} className={cn("block tabular-nums", w.availableCents < LOW_BALANCE_CENTS && "text-danger")}>
                        {formatMoney(w.availableCents, w.currency)}
                      </span>
                    ))}
                  </Td>
                  <Td align="right">
                    <PartnerRowActions
                      partner={{ id: p.id, company: p.companyName, code: p.code, state: p.state, available: visibleWallets(p.wallets).map((w) => formatMoney(w.availableCents, w.currency)).join(" · "), currencies: CURRENCIES.filter((c) => offered.includes(c) || p.wallets[c].balanceCents !== 0) }}
                      canManage={canManage}
                      canWriteLedger={canWriteLedger}
                    />
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <p className="border-t border-line-soft px-6 py-3 text-xs text-muted">
          {partners.length} of {everyone.length} partner{everyone.length === 1 ? "" : "s"}
        </p>
      </Panel>
    </div>
  );
}
