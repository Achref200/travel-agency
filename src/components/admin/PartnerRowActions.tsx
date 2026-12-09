"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MoreHorizontal } from "lucide-react";
import { Dialog } from "radix-ui";
import { Menu, MenuItem, MenuLabel, MenuSeparator } from "@/components/app/Menu";
import { Sheet } from "@/components/app/Sheet";
import { ActionForm, Field, SubmitButton } from "@/components/app/forms";
import { buttonStyles } from "@/components/app/ui";
import { DEFAULT_CURRENCY, type Currency } from "@/server/money";
import { recordEntryAction, resendActivationAction, setSuspendedAction } from "@/app/admin/(protected)/platform-actions";

type Props = {
  partner: { id: string; company: string; code: string; state: "active" | "invited" | "suspended"; available: string; currencies: Currency[] };
  canManage: boolean;
  canWriteLedger: boolean;
};

/**
 * "…" menu on a partner row: the frequent account jobs without opening the
 * partner page. Money goes through a side sheet (the full form, with the
 * current available balance in view); account changes through a confirm.
 */
export function PartnerRowActions({ partner, canManage, canWriteLedger }: Props) {
  const router = useRouter();
  const [sheet, setSheet] = useState(false);
  const [confirm, setConfirm] = useState<null | "suspend" | "reactivate" | "resend">(null);

  return (
    <>
      <Menu
        label={`Actions for ${partner.company}`}
        trigger={
          <button type="button" className="inline-flex size-8 items-center justify-center rounded-sm text-muted hover:bg-surface hover:text-ink" aria-label={`Actions for ${partner.company}`}>
            <MoreHorizontal className="size-4" />
          </button>
        }
      >
        <MenuLabel>
          {partner.company} · {partner.code}
        </MenuLabel>
        <MenuItem onSelect={() => router.push(`/admin/partners/${partner.id}`)}>Open partner</MenuItem>
        <MenuItem onSelect={() => router.push(`/admin/reservations?status=ALL&partner=${partner.id}`)}>See reservations</MenuItem>
        {canWriteLedger && <MenuItem onSelect={() => setSheet(true)}>Record a movement…</MenuItem>}
        {canManage && (
          <>
            <MenuSeparator />
            {partner.state === "invited" && <MenuItem onSelect={() => setConfirm("resend")}>Resend invitation…</MenuItem>}
            {partner.state === "suspended" ? (
              <MenuItem onSelect={() => setConfirm("reactivate")}>Reactivate…</MenuItem>
            ) : (
              <MenuItem danger onSelect={() => setConfirm("suspend")}>
                Suspend…
              </MenuItem>
            )}
          </>
        )}
      </Menu>

      {canWriteLedger && (
        <Sheet open={sheet} onOpenChange={setSheet} title="Record a movement" description={`${partner.company} · ${partner.available} available now`}>
          <ActionForm action={recordEntryAction} onSuccess={() => setSheet(false)} className="space-y-4">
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
                <input name="amount" inputMode="decimal" required pattern="[0-9 ]+([.,][0-9]{1,2})?" placeholder="1500" className="input" />
              </Field>
              <Field label="Currency" name="currency" hint="Wallet it goes to.">
                <select name="currency" className="input" defaultValue={DEFAULT_CURRENCY}>
                  {partner.currencies.map((c) => (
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
            <Field label="Bank or receipt reference" name="externalRef" optional>
              <input name="externalRef" maxLength={100} className="input" />
            </Field>
            <SubmitButton className="w-full" pendingLabel="Recording">
              Record movement
            </SubmitButton>
          </ActionForm>
        </Sheet>
      )}

      {confirm && (
        <Dialog.Root open onOpenChange={(o) => !o && setConfirm(null)}>
          <Dialog.Portal>
            <Dialog.Overlay className="sheet-overlay fixed inset-0 z-50 bg-black/40" />
            <Dialog.Content className="dialog-sheet fixed inset-x-0 bottom-0 z-50 rounded-t-[1.25rem] bg-surface px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 shadow-card focus:outline-none sm:inset-x-0 sm:bottom-auto sm:top-1/3 sm:mx-auto sm:w-[calc(100vw-2rem)] sm:max-w-md sm:rounded-md sm:border sm:border-line sm:p-6">
              <Dialog.Title className="text-lg font-semibold">
                {confirm === "suspend" ? `Suspend ${partner.company}?` : confirm === "reactivate" ? `Reactivate ${partner.company}?` : "Send a new invitation?"}
              </Dialog.Title>
              <Dialog.Description className="mt-2 text-sm text-body">
                {confirm === "suspend"
                  ? "They are signed out everywhere and cannot sign in. Balance, reservations and vouchers stay unchanged."
                  : confirm === "reactivate"
                    ? "They can sign in and book again."
                    : "A fresh set-password link is emailed; earlier links stop working."}
              </Dialog.Description>
              <ActionForm action={confirm === "resend" ? resendActivationAction : setSuspendedAction} onSuccess={() => setConfirm(null)} className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end [&>*]:w-full sm:[&>*]:w-auto">
                <input type="hidden" name="partnerId" value={partner.id} />
                {confirm !== "resend" && <input type="hidden" name="suspend" value={confirm === "suspend" ? "1" : "0"} />}
                <Dialog.Close type="button" className={buttonStyles.ghost}>
                  Keep as is
                </Dialog.Close>
                <SubmitButton variant={confirm === "suspend" ? "danger" : "primary"}>
                  {confirm === "suspend" ? "Suspend partner" : confirm === "reactivate" ? "Reactivate" : "Send invitation"}
                </SubmitButton>
              </ActionForm>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
    </>
  );
}
