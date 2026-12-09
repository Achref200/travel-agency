"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { formText, runAction, type ActionResult } from "@/server/action-result";
import { requireBackOffice } from "@/server/auth/session";
import { approveBooking, cancelBooking, rejectBooking } from "@/server/bookings";
import { DomainError } from "@/server/db";
import { recordManualEntry, reverseEntry } from "@/server/ledger";
import { DEFAULT_CURRENCY, formatMoney, isCurrency, parseAmountToCents } from "@/server/money";
import { markAllRead } from "@/server/notifications";
import { approveApplication, rejectApplication } from "@/server/partners/applications";
import { adminUpdatePartner, resendActivation, setPartnerSuspended } from "@/server/partners/partners";
import { addBlackout, removeBlackout, setLoginCutoffHour, setOfferedCurrencies, setWindowDays } from "@/server/settings";
import { approveSignIn, refuseSignIn } from "@/server/auth/login-approval";
import { redeemVoucher } from "@/server/vouchers/vouchers";
import { inviteMember, resendInvite, setMemberRole, setMemberSuspended } from "@/server/team";

const refresh = () => revalidatePath("/admin", "layout");

// ── Applications ───────────────────────────────────────────────────────────

export async function approveApplicationAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice();
  let partnerId = "";
  let emailSent = true;
  const result = await runAction(async () => {
    ({ partnerId, emailSent } = await approveApplication(actor, formText(form, "id")));
  });
  if (!result.ok) return result;
  refresh();
  redirect(`/admin/partners/${partnerId}?approved=${emailSent ? "1" : "mail_failed"}`);
}

export async function rejectApplicationAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice();
  return runAction(async () => {
    await rejectApplication(actor, formText(form, "id"), formText(form, "reason") || null);
    refresh();
    return "Application rejected. The applicant was notified by email.";
  });
}

// ── Partners ───────────────────────────────────────────────────────────────

export async function recordEntryAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice();
  return runAction(async () => {
    const cents = parseAmountToCents(formText(form, "amount"));
    if (cents === null || cents <= 0) throw new DomainError("invalid_amount", "Enter a positive amount, e.g. 1500 or 1500.50.");
    const type = formText(form, "type") as "DEPOSIT" | "ADJUSTMENT" | "WITHDRAWAL";
    const currency = formText(form, "currency") || DEFAULT_CURRENCY;
    if (!isCurrency(currency)) throw new DomainError("invalid_currency", "Choose one of the offered currencies.");
    await recordManualEntry(actor, formText(form, "partnerId"), {
      type,
      currency,
      amountCents: cents,
      direction: formText(form, "direction") === "debit" ? "debit" : "credit",
      description: formText(form, "description"),
      externalRef: formText(form, "externalRef"),
    });
    refresh();
    return `${formatMoney(cents, currency)} recorded in the ${currency} wallet. The partner was notified.`;
  });
}

export async function reverseEntryAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice();
  return runAction(async () => {
    await reverseEntry(actor, formText(form, "entryId"), formText(form, "reason"));
    refresh();
    return "Entry reversed. Both lines stay on the statement.";
  });
}

export async function updatePartnerAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice();
  return runAction(async () => {
    await adminUpdatePartner(actor, formText(form, "partnerId"), {
      companyName: formText(form, "companyName"),
      contactName: formText(form, "contactName"),
      phone: formText(form, "phone"),
      country: formText(form, "country"),
      city: formText(form, "city"),
      address: formText(form, "address"),
      website: formText(form, "website"),
      registrationNumber: formText(form, "registrationNumber"),
      internalNotes: formText(form, "internalNotes"),
    });
    refresh();
    return "Partner details saved.";
  });
}

export async function setSuspendedAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice();
  const suspend = formText(form, "suspend") === "1";
  return runAction(async () => {
    await setPartnerSuspended(actor, formText(form, "partnerId"), suspend);
    refresh();
    return suspend ? "Partner suspended and signed out everywhere." : "Partner reactivated.";
  });
}

export async function resendActivationAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice();
  return runAction(async () => {
    const sent = await resendActivation(actor, formText(form, "partnerId"));
    if (!sent) throw new DomainError("mail_failed", "The email could not be sent. Check the email provider in the mailbox log.");
    return "A new activation link was emailed. Older links no longer work.";
  });
}

// ── Reservations ───────────────────────────────────────────────────────────

export async function approveBookingAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice();
  return runAction(async () => {
    const raw = formText(form, "finalPrice").trim();
    const finalCents = raw ? parseAmountToCents(raw) : null;
    if (raw && (finalCents === null || finalCents <= 0)) throw new DomainError("invalid_amount", "Enter a valid final price or leave it empty.");
    const { voucher, emailSent } = await approveBooking(actor, formText(form, "reference"), finalCents);
    refresh();
    return emailSent ? `Confirmed. Voucher ${voucher.code} was emailed to the partner.` : `Confirmed with voucher ${voucher.code}, but the email failed — the partner can still download it.`;
  });
}

export async function rejectBookingAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice();
  return runAction(async () => {
    await rejectBooking(actor, formText(form, "reference"), formText(form, "reason") || null);
    refresh();
    return "Request declined. The held amount was released and the partner notified.";
  });
}

export async function cancelBookingAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice();
  return runAction(async () => {
    const { refundedCents, currency } = await cancelBooking(actor, formText(form, "reference"), formText(form, "reason") || null);
    refresh();
    return refundedCents > 0 ? `Cancelled. ${formatMoney(refundedCents, currency)} refunded and the voucher revoked.` : "Cancelled. Nothing had been charged.";
  });
}

// ── Vouchers ───────────────────────────────────────────────────────────────

export async function redeemVoucherAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice();
  const code = formText(form, "code");
  const result = await redeemVoucher(actor, code, formText(form, "s") || null);
  refresh();
  if (result.ok) return { ok: true, message: `Voucher ${code.toUpperCase()} marked as used.` };
  const messages = {
    not_found: "No voucher has this code.",
    already_redeemed: "This voucher was already used. Do not accept it.",
    revoked: "This voucher was revoked. Do not accept it.",
    forged: "The QR code does not match this voucher. It may be forged — do not accept it.",
  } as const;
  return { ok: false, error: messages[result.reason] };
}

// ── Settings ───────────────────────────────────────────────────────────────

export async function setWindowAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice();
  return runAction(async () => {
    await setWindowDays(actor, Number(formText(form, "days")));
    refresh();
    return "Booking window updated.";
  });
}

export async function addBlackoutAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice();
  return runAction(async () => {
    await addBlackout(actor, {
      label: formText(form, "label"),
      startDate: formText(form, "startDate"),
      endDate: formText(form, "endDate"),
      recurring: formText(form, "recurring") === "on",
    });
    refresh();
    return "Closed period added.";
  });
}

export async function removeBlackoutAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice();
  return runAction(async () => {
    await removeBlackout(actor, formText(form, "id"));
    refresh();
    return "Closed period removed.";
  });
}

export async function markAdminNotificationsReadAction(): Promise<void> {
  const actor = await requireBackOffice();
  await markAllRead(actor.userId);
  refresh();
}

// ── Team ───────────────────────────────────────────────────────────────────

export async function inviteMemberAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice("team.manage");
  return runAction(async () => {
    const { emailSent } = await inviteMember(actor, {
      name: formText(form, "name"),
      email: formText(form, "email"),
      role: formText(form, "role") === "ADMIN" ? "ADMIN" : "STAFF",
    });
    revalidatePath("/admin/team");
    return emailSent ? "Invitation sent." : "Account created, but the invitation email failed. Use “Resend” once email works.";
  });
}

export async function resendInviteAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice("team.manage");
  return runAction(async () => {
    const sent = await resendInvite(actor, formText(form, "userId"));
    if (!sent) throw new DomainError("mail_failed", "The email could not be sent.");
    return "A new invitation was sent.";
  });
}

export async function setMemberSuspendedAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice("team.manage");
  const suspend = formText(form, "suspend") === "1";
  return runAction(async () => {
    await setMemberSuspended(actor, formText(form, "userId"), suspend);
    revalidatePath("/admin/team");
    return suspend ? "Suspended and signed out everywhere." : "Reactivated.";
  });
}

export async function setMemberRoleAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice("team.manage");
  const role = formText(form, "role") === "ADMIN" ? "ADMIN" : "STAFF";
  return runAction(async () => {
    await setMemberRole(actor, formText(form, "userId"), role);
    revalidatePath("/admin/team");
    return role === "ADMIN" ? "Now an administrator. They were signed out to apply the change." : "Now staff. They were signed out to apply the change.";
  });
}

// ── System check ───────────────────────────────────────────────────────────

/** Send a test email to the signed-in administrator through the live transport. */
export async function sendTestEmailAction(): Promise<ActionResult> {
  const actor = await requireBackOffice("settings.manage");
  const { sendEmail } = await import("@/server/email/send");
  const { systemTestEmail } = await import("@/server/email/templates");
  const result = await sendEmail(systemTestEmail(actor.email));
  revalidatePath("/admin/mailbox");
  if (result.status === "SENT") return { ok: true, message: `Test email sent to ${actor.email}. Check the inbox (and the spam folder).` };
  if (result.status === "LOGGED") return { ok: false, error: "No mailbox is configured, so the email was only logged (Admin → Sent emails). Set the SMTP_* variables." };
  return { ok: false, error: `The mail server refused it: ${result.error ?? "unknown error"}` };
}

// ── Partner sign-ins ───────────────────────────────────────────────────────

const TUNIS_TIME = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Tunis", hour: "2-digit", minute: "2-digit" });

export async function approveSignInAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice("partners.approveLogin");
  return runAction(async () => {
    const { until } = await approveSignIn(actor, formText(form, "id"));
    refresh();
    return `Sign-in approved. The session ends at ${TUNIS_TIME.format(until)} (Tunis time).`;
  });
}

export async function refuseSignInAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice("partners.approveLogin");
  return runAction(async () => {
    await refuseSignIn(actor, formText(form, "id"));
    refresh();
    return "Sign-in refused. The partner is signed out on that device.";
  });
}

export async function setCutoffHourAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice();
  return runAction(async () => {
    await setLoginCutoffHour(actor, Number(formText(form, "hour")));
    refresh();
    return "Partner session end time updated.";
  });
}

export async function setCurrenciesAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requireBackOffice();
  return runAction(async () => {
    await setOfferedCurrencies(actor, form.getAll("currencies").map(String));
    refresh();
    return "Currencies updated.";
  });
}
