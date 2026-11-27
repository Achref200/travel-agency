import type { Metadata } from "next";
import Link from "next/link";
import { Badge, ButtonLink, EmptyState, PageHeader, Panel, Table, Td, Th } from "@/components/app/ui";
import { requireBackOffice } from "@/server/auth/session";
import { formatMoney } from "@/server/money";
import { listPartners } from "@/server/partners/partners";

export const metadata: Metadata = { title: "Partners" };

export default async function PartnersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const actor = await requireBackOffice();
  const { q } = await searchParams;
  const partners = await listPartners(actor, q);
  const totals = partners.reduce(
    (acc, p) => ({ balance: acc.balance + p.balance.balanceCents, held: acc.held + p.balance.heldCents }),
    { balance: 0, held: 0 },
  );

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Partners"
        description={`${partners.length} partner${partners.length === 1 ? "" : "s"} · ${formatMoney(totals.balance)} on balances, of which ${formatMoney(totals.held)} held for pending requests.`}
        actions={<ButtonLink href="/admin/partners/applications">Applications</ButtonLink>}
      />
      <Panel flush>
        <form action="/admin/partners" className="border-b border-line-soft px-6 py-4">
          <input name="q" defaultValue={q} placeholder="Search by company, contact, email or code" aria-label="Search partners" className="h-10 w-full max-w-md rounded-full border border-line-strong px-4 text-sm outline-none focus:border-ink" />
        </form>
        {partners.length === 0 ? (
          <EmptyState title={q ? "No partner matches this search" : "No partners yet"}>
            {q ? undefined : "Approved applications become partners here."}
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
                    {p.user.status === "SUSPENDED" ? (
                      <Badge tone="red">Suspended</Badge>
                    ) : !p.user.activated ? (
                      <Badge tone="gold">Invitation sent</Badge>
                    ) : (
                      <Badge tone="green">Active</Badge>
                    )}
                  </Td>
                  <Td align="right">{p._count.bookings}</Td>
                  <Td align="right">{formatMoney(p.balance.balanceCents)}</Td>
                  <Td align="right" className="font-semibold">{formatMoney(p.balance.availableCents)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
    </div>
  );
}
