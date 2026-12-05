import "server-only";
import type { BookingStatus, Prisma, ProductType } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/server/audit";
import { businessToday, checkStay, formatDateOnly, parseDateOnly } from "@/server/availability";
import { getCatalogHotel, getCatalogRoute, getCatalogTour, listCatalogVehicles, ROOM_CAPACITY } from "@/server/catalog";
import { bookingReference } from "@/server/codes";
import { DomainError, lockPartner, TX_OPTIONS, withUniqueCode } from "@/server/db";
import { sendEmail } from "@/server/email/send";
import {
  bookingApprovedEmail,
  bookingCancelledEmail,
  bookingRejectedEmail,
  bookingRequestedAdminEmail,
  bookingRequestedPartnerEmail,
} from "@/server/email/templates";
import { getBalance } from "@/server/ledger";
import { formatMoney, hotelTotalCents, toCurrency, type Currency } from "@/server/money";
import { emailNotification, notifyAdmins, notifyUser } from "@/server/notifications";
import { getBookingRules } from "@/server/settings";
import { assertCan, type Actor } from "@/server/auth/permissions";
import { issueVoucher, revokeVoucherForBooking } from "@/server/vouchers/vouchers";
import { renderVoucherPdf } from "@/server/vouchers/pdf";
import { voucherUrl } from "@/server/vouchers/signature";
import type { RoomType } from "@/data/hotels";

const ROOM_NAMES: Record<string, string> = { single: "single", couple: "double", triple: "triple", quadruple: "quadruple" };

/** Names as printed on passports (Latin script, accents allowed). */
const personName = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/^[\p{Script=Latin}\p{M}][\p{Script=Latin}\p{M} .'-]*$/u, "Use the name as written in the passport (Latin letters)");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || null);

const common = {
  productSlug: z.string().trim().min(1).max(191),
  startDate: z.string(),
  adults: z.coerce.number().int().min(1).max(40),
  children: z.coerce.number().int().min(0).max(20).default(0),
  leadGuestName: personName,
  leadGuestPhone: optionalText(40),
  guestNames: optionalText(1000),
  notes: optionalText(1000),
};

export const bookingRequestSchema = z.discriminatedUnion("productType", [
  z.object({
    productType: z.literal("HOTEL"),
    roomType: z.enum(["single", "couple", "triple", "quadruple"]),
    rooms: z.coerce.number().int().min(1).max(10),
    endDate: z.string(),
    ...common,
  }),
  z.object({ productType: z.literal("TOUR"), ...common }),
  z.object({
    productType: z.literal("TRANSFER"),
    /** Vehicle slug from the fleet. */
    vehicle: z.string().trim().min(1).max(191),
    pickupTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Choose a pick-up time"),
    flightNumber: z
      .string()
      .trim()
      .max(20)
      .optional()
      .transform((v) => v?.toUpperCase() || null),
    luggage: z.coerce.number().int().min(0).max(40).default(0),
    returnDate: optionalText(10),
    returnTime: z
      .string()
      .optional()
      .transform((v) => v || null),
    ...common,
  }),
]);

export type BookingRequestInput = z.input<typeof bookingRequestSchema>;

export type Quote = {
  productType: ProductType;
  productSlug: string;
  productName: string;
  roomType: RoomType | null;
  rooms: number;
  startDate: Date;
  endDate: Date | null;
  nights: number | null;
  unitPriceCents: number;
  totalCents: number;
  /** The product's currency: the reservation is held and charged in it. */
  currency: Currency;
  /** Transfers only. */
  transfer?: { vehicleName: string; returnDate: Date | null };
};

/** Price a request from the live catalogue. The client never sends a price. */
export async function quote(input: BookingRequestInput, today: Date = businessToday()): Promise<Quote> {
  const data = bookingRequestSchema.parse(input);
  const startDate = parseDateOnly(data.startDate);
  const endDate = data.productType === "HOTEL" ? parseDateOnly(data.endDate) : null;
  if (!startDate || (data.productType === "HOTEL" && !endDate)) {
    throw new DomainError("invalid_date", "Choose valid dates.");
  }

  const { windowDays, rules } = await getBookingRules();
  const stay = checkStay({ start: startDate, end: endDate, today, windowDays, rules });
  if (!stay.ok) throw new DomainError(stay.code, stay.message);

  if (data.productType === "HOTEL") {
    const hotel = await getCatalogHotel(data.productSlug);
    if (!hotel) throw new DomainError("not_found", "This hotel is not available.");
    const unit = hotel.rates[data.roomType];
    if (unit <= 0) throw new DomainError("on_request", "This room type is priced on request — contact Marwen Travel.");
    const capacity = ROOM_CAPACITY[data.roomType] * data.rooms;
    if (data.adults + data.children > capacity) {
      const rooms = `${data.rooms} ${ROOM_NAMES[data.roomType]} room${data.rooms > 1 ? "s" : ""}`;
      throw new DomainError("capacity", `${rooms} ${data.rooms > 1 ? "sleep" : "sleeps"} at most ${capacity} guest${capacity > 1 ? "s" : ""}. Choose a larger room or add a room.`);
    }
    const nights = stay.nights!;
    return {
      productType: "HOTEL",
      productSlug: hotel.slug,
      productName: hotel.name,
      roomType: data.roomType,
      rooms: data.rooms,
      startDate,
      endDate,
      nights,
      unitPriceCents: unit,
      totalCents: hotelTotalCents(unit, nights, data.rooms),
      currency: hotel.currency,
    };
  }

  if (data.productType === "TRANSFER") return quoteTransfer(data, startDate, today, windowDays, rules);

  const tour = await getCatalogTour(data.productSlug);
  if (!tour) throw new DomainError("not_found", "This excursion is not available.");
  if (tour.priceCents <= 0) throw new DomainError("on_request", "This excursion is priced on request — contact Marwen Travel.");
  const people = data.adults + data.children;
  return {
    productType: "TOUR",
    productSlug: tour.slug,
    productName: tour.name,
    roomType: null,
    rooms: 1,
    startDate,
    endDate: null,
    nights: null,
    unitPriceCents: tour.priceCents,
    totalCents: tour.priceType === "group" ? tour.priceCents : tour.priceCents * people,
    currency: tour.currency,
  };
}

type TransferInput = Extract<z.output<typeof bookingRequestSchema>, { productType: "TRANSFER" }>;

/**
 * Transfers: the route price is per vehicle, one way; a return doubles it.
 * The vehicle must seat everyone and take the luggage. Both the outbound and
 * the return day follow the same booking window and closed periods.
 */
async function quoteTransfer(data: TransferInput, startDate: Date, today: Date, windowDays: number, rules: Awaited<ReturnType<typeof getBookingRules>>["rules"]): Promise<Quote> {
  const route = await getCatalogRoute(data.productSlug);
  if (!route) throw new DomainError("not_found", "This route is not available.");
  if (route.priceCents <= 0) throw new DomainError("on_request", "This route is priced on request — contact Marwen Travel.");
  const vehicle = (await listCatalogVehicles()).find((v) => v.slug === data.vehicle);
  if (!vehicle) throw new DomainError("not_found", "Choose a vehicle from the fleet.");

  const people = data.adults + data.children;
  if (people > vehicle.passengers) {
    throw new DomainError("capacity", `The ${vehicle.name} seats ${vehicle.passengers}. Choose a larger vehicle for ${people} passengers.`);
  }
  if (data.luggage > vehicle.luggage) {
    throw new DomainError("capacity", `The ${vehicle.name} takes ${vehicle.luggage} bags. Choose a larger vehicle for ${data.luggage} bags.`);
  }

  let returnDate: Date | null = null;
  if (data.returnDate) {
    returnDate = parseDateOnly(data.returnDate);
    if (!returnDate || !data.returnTime) throw new DomainError("invalid_date", "Choose the return date and time, or remove the return.");
    if (returnDate < startDate) throw new DomainError("invalid_range", "The return must be after the outbound transfer.");
    const back = checkStay({ start: returnDate, today, windowDays, rules });
    if (!back.ok) throw new DomainError(back.code, `Return: ${back.message}`);
  }

  return {
    productType: "TRANSFER",
    productSlug: route.id,
    productName: `${route.from} → ${route.to}`,
    roomType: null,
    rooms: 1,
    startDate,
    endDate: null,
    nights: null,
    unitPriceCents: route.priceCents,
    totalCents: route.priceCents * (returnDate ? 2 : 1),
    currency: route.currency,
    transfer: { vehicleName: vehicle.name, returnDate },
  };
}

/**
 * A partner books for a client. The quoted amount is held against the
 * available balance (checked under a per-partner row lock) until Marwen
 * decides; nothing is charged yet.
 */
export async function requestBooking(actor: Actor, input: BookingRequestInput) {
  assertCan(actor, "bookings.create");
  if (!actor.partnerId) throw new DomainError("not_partner", "Only partner accounts can book.");
  const partnerId = actor.partnerId;
  const data = bookingRequestSchema.parse(input);
  const q = await quote(input);

  const booking = await prisma.$transaction(async (tx) => {
    await lockPartner(tx, partnerId);
    // Only the wallet in the product's currency can pay: balances never mix.
    const { availableCents } = await getBalance(partnerId, q.currency, tx);
    if (availableCents < q.totalCents) {
      throw new DomainError(
        "insufficient_balance",
        `This reservation costs ${formatMoney(q.totalCents, q.currency)} but your available ${q.currency} balance is ${formatMoney(availableCents, q.currency)}. Top up your ${q.currency} balance with Marwen Travel first.`,
      );
    }
    const row = await withUniqueCode(() =>
      tx.partnerBooking.create({
        data: {
          reference: bookingReference(),
          partnerId,
          productType: q.productType,
          productSlug: q.productSlug,
          productName: q.productName,
          roomType: q.roomType,
          rooms: q.rooms,
          startDate: q.startDate,
          endDate: q.endDate,
          nights: q.nights,
          adults: data.adults,
          children: data.children,
          leadGuestName: data.leadGuestName,
          leadGuestPhone: data.leadGuestPhone,
          guestNames: data.guestNames,
          notes: data.notes,
          ...(data.productType === "TRANSFER"
            ? {
                pickupTime: data.pickupTime,
                flightNumber: data.flightNumber,
                luggage: data.luggage,
                vehicleName: q.transfer!.vehicleName,
                returnDate: q.transfer!.returnDate,
                returnTime: q.transfer!.returnDate ? data.returnTime : null,
              }
            : {}),
          unitPriceCents: q.unitPriceCents,
          quotedCents: q.totalCents,
          currency: q.currency,
        },
      }),
    );
    await audit({ actor, action: "booking.requested", entity: "PartnerBooking", entityId: row.id, data: { reference: row.reference, quotedCents: row.quotedCents } }, tx);
    await notifyAdmins(requestNotice(actor, row), tx);
    return row;
  }, TX_OPTIONS);

  const partner = await prisma.partner.findUniqueOrThrow({ where: { id: partnerId }, include: { user: true } });
  const { availableCents } = await getBalance(partnerId, q.currency);
  await Promise.all([
    sendEmail(bookingRequestedAdminEmail(booking, { ...partner, email: partner.user.email }, availableCents)),
    sendEmail(bookingRequestedPartnerEmail(partner.user.email, booking)),
  ]);
  // contact@ already has the detailed request email above.
  await emailNotification({ kind: "admins" }, requestNotice(actor, booking), { skipOpsInbox: true });
  return booking;
}

function requestNotice(actor: Actor, row: { productName: string; reference: string; startDate: Date; quotedCents: number; currency: string }) {
  return {
    kind: "booking.requested",
    title: `${actor.companyName} requests ${row.productName}`,
    body: `${row.reference} · ${formatDateOnly(row.startDate)} · ${formatMoney(row.quotedCents, row.currency)}`,
    href: `/admin/reservations/${row.reference}`,
  };
}

const bookingWithPartner = { partner: { include: { user: { select: { id: true, email: true } } } }, voucher: true } as const;

async function findForDecision(reference: string) {
  const booking = await prisma.partnerBooking.findUnique({ where: { reference }, include: bookingWithPartner });
  if (!booking) throw new DomainError("not_found", "Reservation not found.");
  return booking;
}

/**
 * Confirm a reservation: charge the partner, issue the single-use voucher and
 * email it. Charge + voucher + status change are one transaction, so there is
 * never a voucher without a charge or a charge without a voucher.
 *
 * `finalCents` lets Marwen confirm at a different price than quoted (e.g. a
 * negotiated rate); a higher price must still fit the available balance.
 */
export async function approveBooking(actor: Actor, reference: string, finalCents?: number | null) {
  assertCan(actor, "bookings.decide");
  const found = await findForDecision(reference);

  const { booking, voucher } = await prisma.$transaction(async (tx) => {
    await lockPartner(tx, found.partnerId);
    const current = await tx.partnerBooking.findUniqueOrThrow({ where: { id: found.id } });
    if (current.status !== "PENDING") throw new DomainError("not_pending", `This reservation is already ${current.status.toLowerCase()}.`);

    const amount = finalCents ?? current.quotedCents;
    if (!Number.isInteger(amount) || amount <= 0) throw new DomainError("invalid_amount", "Enter a valid final price.");
    if (amount > current.quotedCents) {
      // The quote is already held; only the difference needs fresh balance.
      const currency = toCurrency(current.currency);
      const { availableCents } = await getBalance(current.partnerId, currency, tx);
      if (availableCents < amount - current.quotedCents) {
        throw new DomainError("insufficient_balance", `The partner only has ${formatMoney(availableCents, currency)} available in ${currency} beyond this hold.`);
      }
    }

    const { count } = await tx.partnerBooking.updateMany({
      where: { id: current.id, status: "PENDING" },
      data: { status: "APPROVED", finalCents: amount, decidedAt: new Date(), decidedById: actor.userId },
    });
    if (count !== 1) throw new DomainError("not_pending", "This reservation was decided by someone else.");

    await tx.ledgerEntry.create({
      data: {
        partnerId: current.partnerId,
        type: "BOOKING_CHARGE",
        amountCents: -amount,
        currency: current.currency,
        description: `${current.productName} · ${formatDateOnly(current.startDate)} · ${current.leadGuestName}`.slice(0, 255),
        bookingId: current.id,
        createdById: actor.userId,
      },
    });
    const voucher = await issueVoucher(tx, current.id, actor);
    await audit({ actor, action: "booking.approved", entity: "PartnerBooking", entityId: current.id, data: { reference, amount, quoted: current.quotedCents, voucher: voucher.code } }, tx);
    await notifyUser(
      found.partner.userId,
      { kind: "booking.approved", title: `Confirmed: ${current.productName}`, body: `${reference} · voucher ${voucher.code}`, href: `/partner/bookings/${reference}` },
      tx,
    );
    return { booking: { ...current, status: "APPROVED" as const, finalCents: amount }, voucher };
  }, TX_OPTIONS);

  const pdf = await renderVoucherPdf({
    code: voucher.code,
    url: voucherUrl(voucher.code, voucher.id, voucher.nonce),
    issuedAt: voucher.issuedAt,
    booking,
    partner: found.partner,
  });
  const mail = await sendEmail(bookingApprovedEmail(found.partner.user.email, booking, voucher.code, pdf));
  return { booking, voucher, emailSent: mail.ok };
}

export async function rejectBooking(actor: Actor, reference: string, reason: string | null) {
  assertCan(actor, "bookings.decide");
  const found = await findForDecision(reference);
  const why = reason?.trim().slice(0, 1000) || null;

  const { count } = await prisma.partnerBooking.updateMany({
    where: { id: found.id, status: "PENDING" },
    data: { status: "REJECTED", rejectionReason: why, decidedAt: new Date(), decidedById: actor.userId },
  });
  if (count !== 1) throw new DomainError("not_pending", "This reservation was already decided.");

  await audit({ actor, action: "booking.rejected", entity: "PartnerBooking", entityId: found.id, data: { reference, reason: why } });
  await notifyUser(found.partner.userId, {
    kind: "booking.rejected",
    title: `Not confirmed: ${found.productName}`,
    body: why ?? reference,
    href: `/partner/bookings/${reference}`,
  }, prisma, { email: false }); // the decline email carries it
  await sendEmail(bookingRejectedEmail(found.partner.user.email, found, why));
}

/**
 * Partners may withdraw their own pending request. Marwen may also cancel a
 * confirmed reservation: the charge is refunded and the voucher revoked in
 * the same transaction. A voucher that was already used cannot be cancelled.
 */
export async function cancelBooking(actor: Actor, reference: string, reason: string | null) {
  const found = await findForDecision(reference);
  const isOwner = actor.partnerId !== null && actor.partnerId === found.partnerId;
  const isAdmin = actor.role === "ADMIN";
  if (!isAdmin && !(isOwner && found.status === "PENDING")) {
    throw new DomainError("forbidden", "This reservation can no longer be cancelled from your account. Contact Marwen Travel.");
  }
  if (isAdmin) assertCan(actor, "bookings.decide");
  const why = reason?.trim().slice(0, 1000) || null;
  if (isAdmin && found.status === "APPROVED" && !why) throw new DomainError("reason_required", "Give a reason for cancelling a confirmed reservation.");

  const refunded = await prisma.$transaction(async (tx) => {
    await lockPartner(tx, found.partnerId);
    const current = await tx.partnerBooking.findUniqueOrThrow({ where: { id: found.id }, include: { voucher: true } });
    if (current.status !== "PENDING" && current.status !== "APPROVED") {
      throw new DomainError("not_cancellable", `This reservation is already ${current.status.toLowerCase()}.`);
    }
    if (current.voucher?.status === "REDEEMED") {
      throw new DomainError("redeemed", "The voucher was already used; this reservation cannot be cancelled.");
    }

    const { count } = await tx.partnerBooking.updateMany({
      where: { id: current.id, status: current.status },
      data: { status: "CANCELLED", cancelledAt: new Date(), cancelledById: actor.userId, cancelReason: why },
    });
    if (count !== 1) throw new DomainError("conflict", "The reservation changed meanwhile — reload and try again.");

    let refundedCents = 0;
    if (current.status === "APPROVED") {
      refundedCents = current.finalCents ?? current.quotedCents;
      await tx.ledgerEntry.create({
        data: {
          partnerId: current.partnerId,
          type: "REFUND",
          amountCents: refundedCents,
          currency: current.currency,
          description: `Cancellation of ${current.reference}${why ? `: ${why}` : ""}`.slice(0, 255),
          bookingId: current.id,
          createdById: actor.userId,
        },
      });
      await revokeVoucherForBooking(tx, current.id, actor, why ?? "Reservation cancelled");
    }
    await audit({ actor, action: "booking.cancelled", entity: "PartnerBooking", entityId: current.id, data: { reference, from: current.status, refundedCents, reason: why } }, tx);
    if (isAdmin) {
      await notifyUser(found.partner.userId, { kind: "booking.cancelled", title: `Cancelled: ${current.productName}`, body: why ?? reference, href: `/partner/bookings/${reference}` }, tx);
    } else {
      await notifyAdmins(withdrawNotice(actor, reference, current.productName), tx);
    }
    return refundedCents;
  }, TX_OPTIONS);

  if (isAdmin) await sendEmail(bookingCancelledEmail(found.partner.user.email, found, why, refunded));
  else await emailNotification({ kind: "admins" }, withdrawNotice(actor, reference, found.productName));
  return { refundedCents: refunded, currency: toCurrency(found.currency) };
}

function withdrawNotice(actor: Actor, reference: string, productName: string) {
  return { kind: "booking.withdrawn", title: `${actor.companyName} withdrew ${reference}`, body: productName, href: `/admin/reservations/${reference}` };
}

// ── Queries ────────────────────────────────────────────────────────────────

export const BOOKING_SORTS = {
  newest: { createdAt: "desc" },
  oldest: { createdAt: "asc" },
  checkin_asc: { startDate: "asc" },
  checkin_desc: { startDate: "desc" },
  amount_desc: { quotedCents: "desc" },
} as const satisfies Record<string, Prisma.PartnerBookingOrderByWithRelationInput>;

export type BookingSort = keyof typeof BOOKING_SORTS;

export type BookingFilter = {
  partnerId?: string;
  status?: BookingStatus;
  productType?: ProductType;
  q?: string;
  /** Inclusive range on the check-in / service date. */
  from?: Date | null;
  to?: Date | null;
  /** Range on when the request was made. */
  requestedFrom?: Date | null;
  requestedTo?: Date | null;
  /** Range on the amount (final if confirmed, else quoted), in cents. */
  minCents?: number | null;
  maxCents?: number | null;
  sort?: BookingSort;
  page?: number;
  pageSize?: number;
};

export async function listBookings(filter: BookingFilter) {
  const q = filter.q?.trim();
  const where: Prisma.PartnerBookingWhereInput = {
    ...(filter.partnerId ? { partnerId: filter.partnerId } : {}),
    ...(filter.status ? { status: filter.status } : {}),
    ...(filter.productType ? { productType: filter.productType } : {}),
    ...(filter.from || filter.to
      ? { startDate: { ...(filter.from ? { gte: filter.from } : {}), ...(filter.to ? { lte: filter.to } : {}) } }
      : {}),
    ...(filter.requestedFrom || filter.requestedTo
      ? {
          createdAt: {
            ...(filter.requestedFrom ? { gte: filter.requestedFrom } : {}),
            // Inclusive end day.
            ...(filter.requestedTo ? { lt: new Date(filter.requestedTo.getTime() + 86_400_000) } : {}),
          },
        }
      : {}),
    ...(filter.minCents != null || filter.maxCents != null
      ? { quotedCents: { ...(filter.minCents != null ? { gte: filter.minCents } : {}), ...(filter.maxCents != null ? { lte: filter.maxCents } : {}) } }
      : {}),
    ...(q
      ? {
          OR: [
            { reference: { contains: q.toUpperCase() } },
            { leadGuestName: { contains: q } },
            { productName: { contains: q } },
            { partner: { companyName: { contains: q } } },
            { partner: { code: { contains: q.toUpperCase() } } },
          ],
        }
      : {}),
  };
  const pageSize = Math.min(filter.pageSize ?? 20, 100);
  const page = Math.max(1, filter.page ?? 1);
  const [rows, total] = await Promise.all([
    prisma.partnerBooking.findMany({
      where,
      orderBy: [BOOKING_SORTS[filter.sort ?? "newest"], { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { voucher: { select: { code: true, status: true } }, partner: { select: { companyName: true, code: true } } },
    }),
    prisma.partnerBooking.count({ where }),
  ]);
  return { rows, total, page, pageSize, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function getBookingForActor(actor: Actor, reference: string) {
  const booking = await prisma.partnerBooking.findUnique({
    where: { reference },
    include: {
      voucher: true,
      partner: { include: { user: { select: { email: true } } } },
      ledger: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!booking) return null;
  if (actor.role !== "ADMIN" && booking.partnerId !== actor.partnerId) return null;
  return booking;
}

export async function bookingCounts(partnerId?: string) {
  const rows = await prisma.partnerBooking.groupBy({
    by: ["status"],
    where: partnerId ? { partnerId } : {},
    _count: { _all: true },
  });
  const count = (s: BookingStatus) => rows.find((r) => r.status === s)?._count._all ?? 0;
  return { PENDING: count("PENDING"), APPROVED: count("APPROVED"), REJECTED: count("REJECTED"), CANCELLED: count("CANCELLED") };
}

/** Confirmed stays starting within the next `days` days. */
export async function upcomingStays(partnerId: string | undefined, days = 14) {
  const today = businessToday();
  return prisma.partnerBooking.findMany({
    where: {
      ...(partnerId ? { partnerId } : {}),
      status: "APPROVED",
      startDate: { gte: today, lte: new Date(today.getTime() + days * 86_400_000) },
    },
    orderBy: { startDate: "asc" },
    take: 10,
    include: { voucher: { select: { code: true, status: true } }, partner: { select: { companyName: true } } },
  });
}
