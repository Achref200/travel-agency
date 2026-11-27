import "server-only";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { audit } from "@/server/audit";
import { voucherCode } from "@/server/codes";
import { DomainError, withUniqueCode, type Tx } from "@/server/db";
import { notifyUser } from "@/server/notifications";
import { assertCan, type Actor } from "@/server/auth/permissions";
import { isGenuineSignature, voucherUrl } from "./signature";
import { renderVoucherPdf } from "./pdf";

const newNonce = () => randomBytes(16).toString("hex");

/** Issue inside the approval transaction so a voucher exists iff the charge does. */
export async function issueVoucher(tx: Tx, bookingId: string, actor: Actor) {
  return withUniqueCode(() =>
    tx.voucher.create({
      data: { bookingId, code: voucherCode(), nonce: newNonce(), issuedById: actor.userId },
    }),
  );
}

/** Revoke inside a cancellation transaction. A redeemed voucher cannot be revoked. */
export async function revokeVoucherForBooking(tx: Tx, bookingId: string, actor: Actor, reason: string) {
  const { count } = await tx.voucher.updateMany({
    where: { bookingId, status: "ISSUED" },
    data: { status: "REVOKED", revokedAt: new Date(), revokedById: actor.userId, revokedReason: reason, nonce: newNonce() },
  });
  return count === 1;
}

const voucherInclude = {
  booking: { include: { partner: { select: { id: true, code: true, companyName: true, userId: true } } } },
} as const;

export type VoucherLookup = Awaited<ReturnType<typeof lookupVoucher>>;

/**
 * Find a voucher by its printed code. `genuine` is true only when the QR
 * signature matches, false when a signature was given and is wrong (forged
 * or tampered), and null when the code was typed in by hand.
 */
export async function lookupVoucher(actor: Actor, code: string, signature?: string | null) {
  assertCan(actor, "vouchers.redeem");
  const normalized = code.trim().toUpperCase();
  const voucher = await prisma.voucher.findUnique({ where: { code: normalized }, include: voucherInclude });
  if (!voucher) return null;
  const genuine = signature ? isGenuineSignature(voucher.id, voucher.nonce, signature) : null;
  return { voucher, genuine };
}

export type RedeemResult =
  | { ok: true; redeemedAt: Date }
  | { ok: false; reason: "not_found" | "already_redeemed" | "revoked" | "forged"; redeemedAt?: Date | null };

/**
 * Mark a voucher used. The single conditional UPDATE is the guarantee: two
 * staff scanning the same voucher at the same moment cannot both succeed,
 * because only one UPDATE can match `status = 'ISSUED'`.
 */
export async function redeemVoucher(actor: Actor, code: string, signature?: string | null): Promise<RedeemResult> {
  assertCan(actor, "vouchers.redeem");
  const found = await lookupVoucher(actor, code, signature);
  if (!found) return { ok: false, reason: "not_found" };
  const { voucher, genuine } = found;

  if (genuine === false) {
    await audit({ actor, action: "voucher.forged_scan", entity: "Voucher", entityId: voucher.id, data: { code: voucher.code } });
    return { ok: false, reason: "forged" };
  }

  const now = new Date();
  const { count } = await prisma.voucher.updateMany({
    where: { id: voucher.id, status: "ISSUED" },
    data: { status: "REDEEMED", redeemedAt: now, redeemedById: actor.userId },
  });

  if (count !== 1) {
    const current = await prisma.voucher.findUniqueOrThrow({ where: { id: voucher.id } });
    await audit({ actor, action: "voucher.reuse_attempt", entity: "Voucher", entityId: voucher.id, data: { status: current.status } });
    return current.status === "REVOKED"
      ? { ok: false, reason: "revoked" }
      : { ok: false, reason: "already_redeemed", redeemedAt: current.redeemedAt };
  }

  await audit({ actor, action: "voucher.redeemed", entity: "Voucher", entityId: voucher.id, data: { code: voucher.code, via: genuine ? "qr" : "manual" } });
  await notifyUser(voucher.booking.partner.userId, {
    kind: "voucher.redeemed",
    title: `Voucher ${voucher.code} was used`,
    body: `${voucher.booking.productName} · ${voucher.booking.leadGuestName}`,
    href: `/partner/bookings/${voucher.booking.reference}`,
  });
  return { ok: true, redeemedAt: now };
}

export async function listVouchers(filter: { status?: "ISSUED" | "REDEEMED" | "REVOKED"; q?: string } = {}) {
  const q = filter.q?.trim();
  return prisma.voucher.findMany({
    where: {
      ...(filter.status ? { status: filter.status } : {}),
      ...(q
        ? {
            OR: [
              { code: { contains: q.toUpperCase() } },
              { booking: { reference: { contains: q.toUpperCase() } } },
              { booking: { leadGuestName: { contains: q } } },
            ],
          }
        : {}),
    },
    include: voucherInclude,
    orderBy: { issuedAt: "desc" },
    take: 200,
  });
}

/** Render the voucher PDF of a booking the actor is allowed to see. */
export async function voucherPdfForBooking(actor: Actor, reference: string): Promise<{ filename: string; pdf: Buffer }> {
  const booking = await prisma.partnerBooking.findUnique({
    where: { reference },
    include: { voucher: true, partner: { select: { id: true, code: true, companyName: true } } },
  });
  const allowed = actor.role === "ADMIN" || (actor.partnerId !== null && booking?.partnerId === actor.partnerId);
  if (!booking || !allowed) throw new DomainError("not_found", "Reservation not found.");
  if (!booking.voucher || booking.status !== "APPROVED") throw new DomainError("no_voucher", "This reservation has no valid voucher.");
  if (booking.voucher.status === "REVOKED") throw new DomainError("revoked", "This voucher was revoked.");

  const pdf = await renderVoucherPdf({
    code: booking.voucher.code,
    url: voucherUrl(booking.voucher.code, booking.voucher.id, booking.voucher.nonce),
    issuedAt: booking.voucher.issuedAt,
    booking,
    partner: booking.partner,
  });
  return { filename: `voucher-${booking.voucher.code}.pdf`, pdf };
}
