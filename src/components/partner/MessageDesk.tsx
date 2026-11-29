"use client";

import { useCallback, useState } from "react";
import { MessageSquare } from "lucide-react";
import { Sheet } from "@/components/app/Sheet";
import { ActionForm, Field, SubmitButton, type ActionResult } from "@/components/app/forms";
import { ResultOverlay } from "@/components/app/ResultOverlay";
import { buttonStyles } from "@/components/app/ui";
import { cn } from "@/lib/utils";
import { messageDeskAction } from "@/app/partner/actions";

/**
 * "Message the desk": a short form in a side sheet. The desk answers by
 * email (Reply-To is the partner), so the conversation lives in both
 * mailboxes — no separate chat to check.
 */
export function MessageDesk({ email, reference, label = "Message the desk", className }: { email: string; reference?: string; label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const closeSent = useCallback(() => setSent(false), []);

  const onResult = (result: ActionResult) => {
    if (!result.ok) return;
    setOpen(false);
    setSent(true);
  };

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Message the Marwen desk"
        description={`The desk replies by email to ${email}, usually within the hour.`}
        trigger={
          <button type="button" className={cn(buttonStyles.secondary, className)}>
            <MessageSquare className="size-4" aria-hidden /> {label}
          </button>
        }
      >
        <ActionForm action={messageDeskAction} onResult={onResult} className="space-y-5">
          {reference && <input type="hidden" name="reference" value={reference} />}
          <Field label="Subject" name="subject">
            <input name="subject" required minLength={3} maxLength={150} defaultValue={reference ? `About ${reference}` : ""} className="input" />
          </Field>
          <Field label="Message" name="message" hint="Dates, guests, a change you need — anything the desk should know.">
            <textarea name="message" required minLength={10} maxLength={4000} rows={7} className="input" />
          </Field>
          <SubmitButton className="w-full" pendingLabel="Sending">
            Send message
          </SubmitButton>
        </ActionForm>
      </Sheet>
      <ResultOverlay open={sent} tone="success" title="Message sent" body={`The desk replies by email to ${email}.`} onClose={closeSent} />
    </>
  );
}
