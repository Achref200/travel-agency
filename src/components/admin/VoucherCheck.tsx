"use client";

import { useCallback, useState } from "react";
import { ActionForm, SubmitButton, type ActionResult } from "@/components/app/forms";
import { ResultOverlay, type ResultTone } from "@/components/app/ResultOverlay";
import { redeemVoucherAction } from "@/app/admin/(protected)/platform-actions";

type Verdict = { tone: "good" | "bad" | "warn"; title: string; body?: string };
const TONE: Record<Verdict["tone"], ResultTone> = { good: "success", bad: "error", warn: "warning" };

/**
 * The moment of truth at the desk, as a phone app would present it: the scan
 * verdict appears once as an iOS-style card (green check, or red cross with
 * the "wrong passcode" shake), then "Mark as used" answers the same way.
 *
 * The opening card is shown once, on arrival: after a successful "Mark as
 * used" the page refreshes and its verdict becomes "Already used" — that must
 * not replay as a failure. Later outcomes come only from the action result.
 */
export function VoucherCheck({ verdict, canRedeem, code, signature, guest }: { verdict: Verdict; canRedeem: boolean; code: string; signature?: string; guest: string }) {
  const [card, setCard] = useState<{ open: boolean; tone: ResultTone; title: string; body?: string }>({
    open: true,
    tone: TONE[verdict.tone],
    title: verdict.title,
    body: verdict.tone === "good" ? `Lead guest: ${guest}` : verdict.body,
  });
  const close = useCallback(() => setCard((c) => ({ ...c, open: false })), []);

  const onResult = (result: ActionResult) =>
    setCard(
      result.ok
        ? { open: true, tone: "success", title: "Voucher accepted", body: `${code} is now used. Welcome ${guest}.` }
        : { open: true, tone: "error", title: "Do not accept", body: result.error },
    );

  return (
    <>
      {canRedeem && (
        <ActionForm action={redeemVoucherAction} quiet onResult={onResult} className="mt-5">
          <input type="hidden" name="code" value={code} />
          {signature && <input type="hidden" name="s" value={signature} />}
          <SubmitButton variant="primaryLg" className="w-full" pendingLabel="Marking as used">
            Mark as used
          </SubmitButton>
        </ActionForm>
      )}
      <ResultOverlay open={card.open} tone={card.tone} title={card.title} body={card.body} onClose={close} closeLabel={card.tone === "error" ? "I won't accept it" : "OK"} />
    </>
  );
}

/** A scanned or typed code that matches no voucher: the failure card, once. */
export function UnknownCode({ code }: { code: string }) {
  const [open, setOpen] = useState(true);
  const close = useCallback(() => setOpen(false), []);
  return <ResultOverlay open={open} tone="error" title="Unknown voucher" body={`No voucher has the code ${code}. Do not accept it.`} onClose={close} closeLabel="I won't accept it" />;
}
