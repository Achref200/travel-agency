import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { WalletTickets } from "@/components/app/BalanceTicket";
import { ConfirmAction } from "@/components/app/ConfirmAction";
import { ActionForm, Field, SubmitButton } from "@/components/app/forms";
import { Amount, Badge, BOOKING_STATUS, Details, EmptyState, Panel, StatusBadge, Table, Td, Th } from "@/components/app/ui";
import { formatDateOnly } from "@/server/availability";
import { listBookings } from "@/server/bookings";
import { requireBackOffice } from "@/server/auth/session";
import { getOfferedCurrencies } from "@/server/settings";
import { can } from "@/server/auth/permissions";
import { getStatement, getWallets, LEDGER_LABELS } from "@/server/ledger";
import { CURRENCIES, DEFAULT_CURRENCY, formatMoney } from "@/server/money";
import { getPartnerForAdmin } from "@/server/partners/partners";
import { recordEntryAction, resendActivationAction, reverseEntryAction, setSuspendedAction, updatePartnerAction } from "../../platform-actions";

export const metadata: Metadata = { title: "Partner" };

const when = (d: Date) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(d);

export default async function AdminPartnerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ approved?: string }> }) {
  const actor = await requireBackOffice();
  const [{ id }, { approved }] = await Promise.all([params, searchParams]);
  const partner = await getPartnerForAdmin(actor, id);
  if (!partner) notFound();
  const [wallets, statement, bookings, offered] = await Promise.all([getWallets(id), getStatement(id), listBookings({ partnerId: id, pageSize: 10 }), getOfferedCurrencies()]);
  // Offered currencies, plus any wallet still holding money so it can be returned or corrected.
  const entryCurrencies = CURRENCIES.filter((c) => offered.includes(c) || wallets[c].balanceCents !== 0);
  const suspended = partner.user.status === "SUSPENDED";
  // Staff can read everything here; money and account changes are admin-only.
  const manage = can(actor, "partners.manage");
  const ledger = can(actor, "ledger.write");

  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/admin/partners" className="mb-5 inline-flex items-center gap-1 text-sm text-ink underline-offset-4 hover:underline">
        <ChevronLeft className="size-4" aria-hidden /> Partners
      </Link>

      {approved && (
        <div className="mb-6 rounded-md border border-line bg-soft px-5 py-4 text-sm" role="status">
          {approved === "1"
            ? `Partner approved. An invitation to set a password was emailed to ${partner.user.email}. Record their first deposit below.`
            : "Partner approved, but the invitation email failed. Use “Resend invitation” once the email provider works."}
        </div>
      )}

      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted">
            Partner {partner.code} · since {new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(partner.createdAt)}
          </p>
          <h1 className="mt-1 text-[1.75rem] font-bold leading-tight">{partner.companyName}</h1>
          <div className="mt-3 flex gap-2">
            {suspended ? <Badge tone="red">Suspended</Badge> : partner.user.activated ? <Badge tone="green">Active</Badge> : <Badge tone="gold">Invitation sent</Badge>}
            {partner.user.lastLoginAt && <Badge>Last sign-in {when(partner.user.lastLoginAt)}</Badge>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {manage && !partner.user.activated && !suspended && (
            <ConfirmAction
              trigger="Resend invitation"
              title="Send a new invitation?"
              description={`A fresh set-password link goes to ${partner.user.email}. Any earlier link stops working.`}
              confirmLabel="Send invitation"
              action={resendActivationAction}
              hidden={{ partnerId: partner.id }}
            />
          )}
          {manage && (
          <ConfirmAction
            trigger={suspended ? "Reactivate" : "Suspend"}
            triggerVariant={suspended ? "secondary" : "dangerOutline"}
            title={suspended ? `Reactivate ${partner.companyName}?` : `Suspend ${partner.companyName}?`}
            description={
              suspended
                ? "The partner can sign in and book again."
                : "The partner is signed out on every device and cannot sign in. Their balance, reservations and vouchers are kept unchanged."
            }
            confirmLabel={suspended ? "Reactivate" : "Suspend partner"}
            confirmVariant={suspended ? "primary" : "danger"}
            action={setSuspendedAction}
            hidden={{ partnerId: partner.id, suspend: suspended ? "0" : "1" }}
          />
          )}
        </div>
      </header>

      <WalletTickets wallets={wallets} />

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <Panel title="Statement" flush>
            {statement.length === 0 ? (
              <EmptyState title="No movement yet">Record the partner’s first deposit to let them book.</EmptyState>
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Date</Th>
                    <Th>Movement</Th>
                    <Th align="right">Amount</Th>
                    <Th align="right">Balance</Th>
                    <Th />
                  </tr>
                </thead>
                <tbody>
                  {statement.map((r) => (
                    <tr key={r.id}>
                      <Td className="whitespace-nowrap text-muted tabular-nums">{when(r.createdAt)}</Td>
                      <Td>
                        <span className="font-medium">{LEDGER_LABELS[r.type]}</span>
                        <span className="block max-w-[22rem] text-xs text-muted">
                          {r.description}
                          {r.externalRef ? ` · Ref. ${r.externalRef}` : ""}
                          {r.bookingReference && (
                            <>
                              {" · "}
                              <Link href={`/admin/reservations/${r.bookingReference}`} className="underline-offset-4 hover:underline">
                                {r.bookingReference}
                              </Link>
                            </>
                          )}
                        </span>
                      </Td>
                      <Td align="right">
                        <Amount cents={r.amountCents} formatted={formatMoney(r.amountCents, r.currency)} signed />
                      </Td>
                      <Td align="right" className="tabular-nums">{formatMoney(r.runningCents, r.currency)}</Td>
                      <Td align="right">
                        {r.reversed ? (
                          <span className="text-xs text-muted">Reversed</span>
                        ) : ledger && !r.reversesId && (r.type === "DEPOSIT" || r.type === "ADJUSTMENT" || r.type === "WITHDRAWAL") ? (
                          <ConfirmAction
                            trigger="Reverse"
                            triggerVariant="ghost"
                            title="Reverse this entry?"
                            description={`An opposite entry of ${formatMoney(-r.amountCents, r.currency)} is added and linked to it. Both stay visible to the partner — nothing is deleted.`}
                            confirmLabel="Reverse entry"
                            confirmVariant="danger"
                            action={reverseEntryAction}
                            hidden={{ entryId: r.id }}
                            reason={{ label: "Why is it reversed?", required: true, placeholder: "Amount typed wrong" }}
                          />
                        ) : null}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            )}
          </Panel>

          <Panel title="Latest reservations" flush actions={<Link href={`/admin/reservations?status=ALL&q=${encodeURIComponent(partner.code)}`} className="text-sm underline-offset-4 hover:underline">All</Link>}>
            {bookings.rows.length === 0 ? (
              <EmptyState title="No reservation yet" />
            ) : (
              <Table>
                <thead>
                  <tr>
                    <Th>Reference</Th>
                    <Th>Guest</Th>
                    <Th>Check-in</Th>
                    <Th>Status</Th>
                    <Th align="right">Amount</Th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.rows.map((b) => (
                    <tr key={b.id} className="hover:bg-soft">
                      <Td>
                        <Link href={`/admin/reservations/${b.reference}`} className="font-semibold underline-offset-4 hover:underline">
                          {b.reference}
                        </Link>
                        <span className="block max-w-[14rem] truncate text-xs text-muted">{b.productName}</span>
                      </Td>
                      <Td>{b.leadGuestName}</Td>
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
        </div>

        <div className="space-y-6">
          {ledger && (
          <Panel title="Record a movement">
            <ActionForm action={recordEntryAction} className="space-y-4" resetOnSuccess>
              <input type="hidden" name="partnerId" value={partner.id} />
              <Field label="Type" name="type">
                <select name="type" className="input" defaultValue="DEPOSIT">
                  <option value="DEPOSIT">Deposit received</option>
                  <option value="WITHDRAWAL">Money returned to partner</option>
                  <option value="ADJUSTMENT">Adjustment</option>
                </select>
              </Field>
              <div className="grid grid-cols-[1fr_7rem] gap-3">
                <Field label="Amount" name="amount">
                  <input name="amount" inputMode="decimal" required placeholder="5000" className="input" />
                </Field>
                <Field label="Currency" name="currency" hint="Wallet it goes to.">
                  <select name="currency" className="input" defaultValue={DEFAULT_CURRENCY}>
                    {entryCurrencies.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field label="Adjustment direction" name="direction" hint="Only used for adjustments.">
                <select name="direction" className="input" defaultValue="credit">
                  <option value="credit">Credit the partner (+)</option>
                  <option value="debit">Debit the partner (−)</option>
                </select>
              </Field>
              <Field label="Description" name="description" hint="Shown to the partner on their statement.">
                <input name="description" required minLength={3} maxLength={255} placeholder="Bank transfer received" className="input" />
              </Field>
              <Field label="Bank or receipt reference" name="externalRef">
                <input name="externalRef" maxLength={100} className="input" />
              </Field>
              <SubmitButton className="w-full" pendingLabel="Recording">Record movement</SubmitButton>
            </ActionForm>
          </Panel>
          )}

          <Panel title="Contact">
            <Details
              items={[
                ["Contact", partner.contactName],
                ["Sign-in email", partner.user.email],
                ["Phone", partner.phone],
              ]}
            />
          </Panel>

          {manage && (
          <Panel title="Company details">
            <ActionForm action={updatePartnerAction} className="space-y-4">
              <input type="hidden" name="partnerId" value={partner.id} />
              <Field label="Company" name="companyName">
                <input name="companyName" defaultValue={partner.companyName} required className="input" />
              </Field>
              <Field label="Contact name" name="contactName">
                <input name="contactName" defaultValue={partner.contactName} required className="input" />
              </Field>
              <Field label="Phone" name="phone">
                <input name="phone" defaultValue={partner.phone} required className="input" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="City" name="city">
                  <input name="city" defaultValue={partner.city} required className="input" />
                </Field>
                <Field label="Country" name="country">
                  <input name="country" defaultValue={partner.country} required className="input" />
                </Field>
              </div>
              <Field label="Address" name="address">
                <input name="address" defaultValue={partner.address ?? ""} className="input" />
              </Field>
              <Field label="Website" name="website">
                <input name="website" type="url" defaultValue={partner.website ?? ""} className="input" />
              </Field>
              <Field label="Registration number" name="registrationNumber">
                <input name="registrationNumber" defaultValue={partner.registrationNumber ?? ""} className="input" />
              </Field>
              <Field label="Internal notes" name="internalNotes" hint="Never shown to the partner.">
                <textarea name="internalNotes" rows={4} defaultValue={partner.internalNotes ?? ""} className="input" />
              </Field>
              <SubmitButton variant="secondary" pendingLabel="Saving">Save details</SubmitButton>
            </ActionForm>
          </Panel>
          )}
        </div>
      </div>
    </div>
  );
}
