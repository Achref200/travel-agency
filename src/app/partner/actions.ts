"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { rateLimit } from "@/lib/rate-limit";
import { formText, runAction, type ActionResult } from "@/server/action-result";
import { changePassword, requestPasswordReset, setPasswordWithToken, verifyLogin } from "@/server/auth/accounts";
import { currentSignIn, endSession, HOME_PATH, requirePartner, startSession, WAITING_PATH } from "@/server/auth/session";
import { announceSignInRequest } from "@/server/auth/login-approval";
import { cancelBooking, quote, requestBooking } from "@/server/bookings";
import { DomainError } from "@/server/db";
import { formatMoney } from "@/server/money";
import { markAllRead } from "@/server/notifications";
import { revokeOwnSession, updateOwnProfile } from "@/server/partners/partners";
import { messageDesk } from "@/server/desk-messages";
import { safeNext } from "@/lib/safe-next";

async function ip(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

// ── Authentication ─────────────────────────────────────────────────────────

export async function signInAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const email = formText(form, "email").trim().toLowerCase();
  const password = formText(form, "password");
  const addr = await ip();

  if (!rateLimit(`partner-login:ip:${addr}`, 10, 5 * 60_000).ok || !rateLimit(`partner-login:acct:${email}`, 8, 15 * 60_000).ok) {
    return { ok: false, error: "Too many attempts. Wait a few minutes, then try again." };
  }
  if (!email || !password) return { ok: false, error: "Enter your email and password." };

  const result = await verifyLogin(email, password, "PARTNER", addr);
  if (!result.ok) {
    return {
      ok: false,
      error: result.error === "suspended" ? "This account is suspended. Contact Marwen Travel." : "That email and password do not match an active partner account.",
    };
  }
  // Right password, but the session waits for Marwen's approval.
  const sessionId = await startSession(result.user);
  await announceSignInRequest(sessionId);
  redirect(`${WAITING_PATH}?next=${encodeURIComponent(safeNext(formText(form, "next")))}`);
}

/** Polled by the waiting page: where this browser's sign-in request stands. */
export async function signInStatusAction(): Promise<"active" | "pending" | "denied" | "expired" | "revoked" | "none"> {
  return (await currentSignIn())?.state ?? "none";
}

/** Give up waiting (or leave after a refusal): end the request and go back to sign-in. */
export async function cancelSignInAction(): Promise<void> {
  await endSession();
  redirect("/partner/login");
}

export async function forgotPasswordAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const email = formText(form, "email").trim();
  const addr = await ip();
  if (!rateLimit(`reset:ip:${addr}`, 5, 15 * 60_000).ok) {
    return { ok: false, error: "Too many requests. Wait a few minutes, then try again." };
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) return { ok: false, error: "Enter the email address of your partner account.", fieldErrors: { email: "Enter a valid email." } };
  await requestPasswordReset(email, addr);
  // Same answer whether or not the account exists.
  return { ok: true, message: "If this email belongs to a partner account, a reset link is on its way. It expires in 1 hour." };
}

export async function setPasswordAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const password = formText(form, "password");
  if (password !== formText(form, "confirm")) {
    return { ok: false, error: "The two passwords do not match.", fieldErrors: { confirm: "Does not match." } };
  }
  const addr = await ip();
  if (!rateLimit(`set-password:${addr}`, 10, 15 * 60_000).ok) return { ok: false, error: "Too many attempts. Try again later." };

  const result = await setPasswordWithToken(formText(form, "token"), password);
  if (!result.ok) return { ok: false, error: result.error, fieldErrors: { password: result.error } };
  const sessionId = await startSession(result.user);
  if (result.user.role === "PARTNER") {
    // A new password does not skip the approval: Marwen still says yes.
    await announceSignInRequest(sessionId);
    redirect(`${WAITING_PATH}?next=${encodeURIComponent("/partner?welcome=1")}`);
  }
  redirect(`${HOME_PATH[result.user.role]}?welcome=1`);
}

// ── Reservations ───────────────────────────────────────────────────────────

function bookingInput(form: FormData) {
  const productType = formText(form, "productType");
  if (productType === "TRANSFER") {
    const withReturn = formText(form, "withReturn") === "1";
    return {
      productType: "TRANSFER" as const,
      productSlug: formText(form, "productSlug"),
      vehicle: formText(form, "vehicle"),
      startDate: formText(form, "startDate"),
      pickupTime: formText(form, "pickupTime"),
      flightNumber: formText(form, "flightNumber"),
      luggage: formText(form, "luggage") || "0",
      returnDate: withReturn ? formText(form, "returnDate") : "",
      returnTime: withReturn ? formText(form, "returnTime") : "",
      adults: formText(form, "adults") || "1",
      children: formText(form, "children") || "0",
      leadGuestName: formText(form, "leadGuestName"),
      leadGuestPhone: formText(form, "leadGuestPhone"),
      guestNames: formText(form, "guestNames"),
      notes: formText(form, "notes"),
    };
  }
  return {
    productType: productType === "TOUR" ? ("TOUR" as const) : ("HOTEL" as const),
    productSlug: formText(form, "productSlug"),
    roomType: formText(form, "roomType") as "single",
    rooms: formText(form, "rooms") || "1",
    startDate: formText(form, "startDate"),
    endDate: formText(form, "endDate"),
    adults: formText(form, "adults") || "1",
    children: formText(form, "children") || "0",
    leadGuestName: formText(form, "leadGuestName"),
    leadGuestPhone: formText(form, "leadGuestPhone"),
    guestNames: formText(form, "guestNames"),
    notes: formText(form, "notes"),
  };
}

export type QuotePreview = { ok: true; total: string; nights: number | null; unit: string; note?: string } | { ok: false; error: string };

/** Live price shown while the partner fills the form. Same code path as the real request. */
export async function previewQuoteAction(form: FormData): Promise<QuotePreview> {
  await requirePartner();
  try {
    const q = await quote(bookingInput(form));
    const unit = formatMoney(q.unitPriceCents, q.currency);
    // The breakdown is described by the same quote that produced the total, never by client state.
    const note = q.transfer
      ? q.transfer.returnDate
        ? `Return trip, 2 × ${unit}`
        : "One way, per vehicle"
      : q.nights === 0
        ? `Same-day use, billed as 1 night × ${unit}`
        : undefined;
    return { ok: true, total: formatMoney(q.totalCents, q.currency), nights: q.nights, unit, note };
  } catch (error) {
    if (error instanceof DomainError) return { ok: false, error: error.message };
    return { ok: false, error: "Complete the dates and guests to see the price." };
  }
}

export async function requestBookingAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requirePartner();
  let reference = "";
  const result = await runAction(async () => {
    reference = (await requestBooking(actor, bookingInput(form))).reference;
  });
  if (!result.ok) return result;
  revalidatePath("/partner", "layout");
  redirect(`/partner/bookings/${reference}?requested=1`);
}

export async function withdrawBookingAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requirePartner();
  return runAction(async () => {
    await cancelBooking(actor, formText(form, "reference"), formText(form, "reason") || null);
    revalidatePath("/partner", "layout");
    return "Request withdrawn. The held amount is available again.";
  });
}

// ── Profile ────────────────────────────────────────────────────────────────

export async function updateProfileAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requirePartner();
  return runAction(async () => {
    await updateOwnProfile(actor, {
      contactName: formText(form, "contactName"),
      phone: formText(form, "phone"),
      address: formText(form, "address"),
      website: formText(form, "website"),
    });
    revalidatePath("/partner", "layout");
    return "Profile saved.";
  });
}

export async function changePasswordAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requirePartner();
  if (formText(form, "next") !== formText(form, "confirm")) {
    return { ok: false, error: "The new passwords do not match.", fieldErrors: { confirm: "Does not match." } };
  }
  const result = await changePassword(actor, formText(form, "current"), formText(form, "next"));
  if (!result.ok) return { ok: false, error: result.error };
  revalidatePath("/partner/profile");
  return { ok: true, message: "Password changed. Your other sessions were signed out." };
}

export async function revokeSessionAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requirePartner();
  const id = formText(form, "sessionId");
  if (id === actor.sessionId) return { ok: false, error: "Use “Sign out” to end the session you are using." };
  await revokeOwnSession(actor, id);
  revalidatePath("/partner/profile");
  return { ok: true, message: "Session signed out." };
}

export async function markNotificationsReadAction(): Promise<void> {
  const actor = await requirePartner();
  await markAllRead(actor.userId);
  revalidatePath("/partner", "layout");
}

// ── Desk messages ──────────────────────────────────────────────────────────

export async function messageDeskAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const actor = await requirePartner();
  return runAction(async () => {
    await messageDesk(actor, { subject: formText(form, "subject"), message: formText(form, "message"), reference: formText(form, "reference") });
    return `Message sent. The desk replies by email to ${actor.email}.`;
  });
}
