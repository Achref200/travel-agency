import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { approveBooking, cancelBooking, getBookingForActor, quote, rejectBooking, requestBooking } from "@/server/bookings";
import { getBalance, getStatement, recordManualEntry, reverseEntry, statementCsv } from "@/server/ledger";
import { lookupVoucher, redeemVoucher, voucherPdfForBooking } from "@/server/vouchers/vouchers";
import { voucherSignature } from "@/server/vouchers/signature";
import { addBlackout, setWindowDays } from "@/server/settings";
import { clearBlackouts, hotelRequest, inDays, makeAdmin, makePartner, prisma, resetOperationalData } from "./helpers";
import type { Actor } from "@/server/auth/permissions";

let admin: Actor;
let achref: Actor;

beforeAll(async () => {
  await resetOperationalData();
  await clearBlackouts();
  admin = await makeAdmin();
});

beforeEach(async () => {
  await setWindowDays(admin, 90);
});

describe("the €5000 scenario", () => {
  it("deposit 5000, book 500 then 1200: both sides see the same numbers", async () => {
    achref = await makePartner("Achref", 500_000, admin);
    expect(await getBalance(achref.partnerId!, "TND")).toMatchObject({ balanceCents: 500_000, availableCents: 500_000, depositedCents: 500_000 });

    // €130 × 3 nights = €390, priced on the server.
    const first = await requestBooking(achref, hotelRequest());
    expect(first.quotedCents).toBe(39_000);
    expect(first.status).toBe("PENDING");
    expect(await getBalance(achref.partnerId!, "TND")).toMatchObject({ balanceCents: 500_000, heldCents: 39_000, availableCents: 461_000 });

    await approveBooking(admin, first.reference, 50_000); // Marwen confirms at €500
    expect(await getBalance(achref.partnerId!, "TND")).toMatchObject({ balanceCents: 450_000, heldCents: 0, availableCents: 450_000, spentCents: 50_000 });

    const second = await requestBooking(achref, hotelRequest({ startDate: inDays(20), endDate: inDays(23), rooms: 3, adults: 6 }));
    await approveBooking(admin, second.reference, 120_000);
    const balance = await getBalance(achref.partnerId!, "TND");
    expect(balance).toMatchObject({ balanceCents: 330_000, spentCents: 170_000, depositedCents: 500_000 });

    const statement = await getStatement(achref.partnerId!);
    expect(statement.map((r) => r.runningCents)).toEqual([330_000, 450_000, 500_000]); // newest first
    expect(statement.map((r) => r.type)).toEqual(["BOOKING_CHARGE", "BOOKING_CHARGE", "DEPOSIT"]);

    const csv = statementCsv(statement);
    expect(csv).toContain("-1200.00");
    expect(csv).toContain("3300.00");
  });

  it("refuses a reservation above the available balance", async () => {
    const poor = await makePartner("Poor", 10_000, admin);
    await expect(requestBooking(poor, hotelRequest())).rejects.toMatchObject({ code: "insufficient_balance" });
    expect(await prisma.partnerBooking.count({ where: { partnerId: poor.partnerId! } })).toBe(0);
  });

  it("two simultaneous requests cannot spend the same balance", async () => {
    const racer = await makePartner("Racer", 50_000, admin); // room for one €390 stay, not two
    const results = await Promise.allSettled([
      requestBooking(racer, hotelRequest()),
      requestBooking(racer, hotelRequest({ startDate: inDays(30), endDate: inDays(33) })),
      requestBooking(racer, hotelRequest({ startDate: inDays(40), endDate: inDays(43) })),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await getBalance(racer.partnerId!, "TND")).availableCents).toBe(11_000);
  });
});

describe("server-side rules", () => {
  it("never trusts a client price and enforces room capacity", async () => {
    const q = await quote({ ...hotelRequest(), quotedCents: 1 } as never);
    expect(q.totalCents).toBe(39_000);
    await expect(quote(hotelRequest({ adults: 3 }))).rejects.toMatchObject({ code: "capacity" });
  });

  it("applies the booking window and admin blackouts", async () => {
    await expect(quote(hotelRequest({ startDate: inDays(89), endDate: inDays(92) }))).rejects.toMatchObject({ code: "too_far" });
    await setWindowDays(admin, 120);
    expect((await quote(hotelRequest({ startDate: inDays(89), endDate: inDays(92) }))).nights).toBe(3);

    await addBlackout(admin, { label: "Congress", startDate: inDays(11), endDate: inDays(11), recurring: false });
    await expect(quote(hotelRequest())).rejects.toMatchObject({ code: "blackout" });
    await clearBlackouts();
  });

  it("rejects non-Latin lead guest names (vouchers must match passports)", async () => {
    await expect(quote(hotelRequest({ leadGuestName: "محمد" }))).rejects.toThrow();
    expect((await quote(hotelRequest({ leadGuestName: "Çağrı Öztürk-Şahin" }))).totalCents).toBe(39_000);
  });

  it("prices tours per person or per group", async () => {
    const perPerson = await quote({ productType: "TOUR", productSlug: "bosphorus-dinner-cruise", startDate: inDays(5), adults: 3, children: 1, leadGuestName: "Ali Ben Ali" });
    expect(perPerson.totalCents).toBe(20_000); // €50 × 4
    const group = await quote({ productType: "TOUR", productSlug: "istanbul-8-hour-tour-with-driver", startDate: inDays(5), adults: 6, leadGuestName: "Ali Ben Ali" });
    expect(group.totalCents).toBe(15_000);
  });
});

describe("decisions", () => {
  it("rejecting releases the hold and records the reason", async () => {
    const p = await makePartner("Rejected", 100_000, admin);
    const b = await requestBooking(p, hotelRequest());
    await rejectBooking(admin, b.reference, "Hotel is fully booked for these dates");
    expect(await getBalance(p.partnerId!, "TND")).toMatchObject({ heldCents: 0, availableCents: 100_000 });
    const mail = await prisma.emailLog.findFirstOrThrow({ where: { to: p.email, template: "booking.rejected" } });
    expect(mail.previewHtml).toContain("Hotel is fully booked");
    await expect(approveBooking(admin, b.reference)).rejects.toMatchObject({ code: "not_pending" });
  });

  it("partners only see and withdraw their own pending requests", async () => {
    const a = await makePartner("Alpha", 100_000, admin);
    const b = await makePartner("Beta", 100_000, admin);
    const booking = await requestBooking(a, hotelRequest());
    expect(await getBookingForActor(b, booking.reference)).toBeNull();
    await expect(cancelBooking(b, booking.reference, null)).rejects.toMatchObject({ code: "forbidden" });
    await expect(voucherPdfForBooking(b, booking.reference)).rejects.toMatchObject({ code: "not_found" });

    await cancelBooking(a, booking.reference, null);
    expect((await getBalance(a.partnerId!, "TND")).availableCents).toBe(100_000);
  });

  it("partners cannot cancel a confirmed reservation themselves", async () => {
    const p = await makePartner("Confirmed", 100_000, admin);
    const b = await requestBooking(p, hotelRequest());
    await approveBooking(admin, b.reference);
    await expect(cancelBooking(p, b.reference, "changed my mind")).rejects.toMatchObject({ code: "forbidden" });
  });

  it("a higher final price must fit the balance", async () => {
    const p = await makePartner("Tight", 40_000, admin);
    const b = await requestBooking(p, hotelRequest()); // 390 held, 10 left
    await expect(approveBooking(admin, b.reference, 41_000)).rejects.toMatchObject({ code: "insufficient_balance" });
    await approveBooking(admin, b.reference, 40_000);
    expect((await getBalance(p.partnerId!, "TND")).balanceCents).toBe(0);
  });
});

describe("single-use vouchers", () => {
  async function approvedVoucher(name: string) {
    const p = await makePartner(name, 100_000, admin);
    const b = await requestBooking(p, hotelRequest());
    const { voucher } = await approveBooking(admin, b.reference);
    return { p, b, voucher, sig: voucherSignature(voucher.id, voucher.nonce) };
  }

  it("is emailed as a PDF on approval and can be downloaded by its owner", async () => {
    const { p, b, voucher } = await approvedVoucher("Pdf");
    const mail = await prisma.emailLog.findFirstOrThrow({ where: { to: p.email, template: "booking.approved" } });
    expect(mail.subject).toContain(voucher.code);
    const { pdf, filename } = await voucherPdfForBooking(p, b.reference);
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(filename).toBe(`voucher-${voucher.code}.pdf`);
  });

  it("redeems once; every later scan is refused and audited", async () => {
    const { voucher, sig } = await approvedVoucher("Once");
    expect(await redeemVoucher(admin, voucher.code, sig)).toMatchObject({ ok: true });
    expect(await redeemVoucher(admin, voucher.code, sig)).toMatchObject({ ok: false, reason: "already_redeemed" });
    expect(await redeemVoucher(admin, voucher.code.toLowerCase(), null)).toMatchObject({ ok: false, reason: "already_redeemed" });
    expect(await prisma.auditLog.count({ where: { action: "voucher.reuse_attempt", entityId: voucher.id } })).toBe(2);
  });

  it("five staff scanning at the same instant: exactly one succeeds", async () => {
    const { voucher, sig } = await approvedVoucher("Race");
    const results = await Promise.all(Array.from({ length: 5 }, () => redeemVoucher(admin, voucher.code, sig)));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });

  it("a forged QR (valid code, wrong signature) is refused and not consumed", async () => {
    const { voucher } = await approvedVoucher("Forged");
    expect(await redeemVoucher(admin, voucher.code, "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA")).toEqual({ ok: false, reason: "forged" });
    expect((await lookupVoucher(admin, voucher.code))!.voucher.status).toBe("ISSUED");
  });

  it("unknown codes are reported as such", async () => {
    expect(await redeemVoucher(admin, "MV-ZZZZ-ZZZZ", null)).toEqual({ ok: false, reason: "not_found" });
  });

  it("cancelling a confirmed reservation refunds, revokes the voucher and kills printed copies", async () => {
    const { p, b, voucher, sig } = await approvedVoucher("Cancel");
    await expect(cancelBooking(admin, b.reference, null)).rejects.toMatchObject({ code: "reason_required" });
    const { refundedCents } = await cancelBooking(admin, b.reference, "Hotel closed for renovation");
    expect(refundedCents).toBe(39_000);
    expect((await getBalance(p.partnerId!, "TND")).balanceCents).toBe(100_000);

    expect(await redeemVoucher(admin, voucher.code, null)).toMatchObject({ ok: false, reason: "revoked" });
    // The nonce rotated, so the QR on the printed copy no longer verifies.
    expect((await lookupVoucher(admin, voucher.code, sig))!.genuine).toBe(false);
    await expect(voucherPdfForBooking(p, b.reference)).rejects.toMatchObject({ code: "no_voucher" });
  });

  it("a used voucher's reservation cannot be cancelled", async () => {
    const { b, voucher, sig } = await approvedVoucher("Used");
    await redeemVoucher(admin, voucher.code, sig);
    await expect(cancelBooking(admin, b.reference, "late request")).rejects.toMatchObject({ code: "redeemed" });
  });

  it("partners cannot redeem", async () => {
    const { p, voucher, sig } = await approvedVoucher("SelfRedeem");
    await expect(redeemVoucher(p, voucher.code, sig)).rejects.toThrow(/Missing permission/);
  });
});

describe("ledger corrections", () => {
  it("withdrawals cannot dig into held money", async () => {
    const p = await makePartner("Withdraw", 50_000, admin);
    await requestBooking(p, hotelRequest()); // 390 held
    await expect(recordManualEntry(admin, p.partnerId!, { type: "WITHDRAWAL", amountCents: 20_000, description: "Refund to partner" })).rejects.toMatchObject({ code: "insufficient_balance" });
    await recordManualEntry(admin, p.partnerId!, { type: "WITHDRAWAL", amountCents: 11_000, description: "Refund to partner" });
    expect((await getBalance(p.partnerId!, "TND")).availableCents).toBe(0);
  });

  it("a mistaken deposit is reversed by a linked entry, never edited or deleted", async () => {
    const p = await makePartner("Typo", 0, admin);
    const wrong = await recordManualEntry(admin, p.partnerId!, { type: "DEPOSIT", amountCents: 1_000_000, description: "Typed 10000 instead of 1000" });
    await reverseEntry(admin, wrong.id, "Amount typed wrong");
    await recordManualEntry(admin, p.partnerId!, { type: "DEPOSIT", amountCents: 100_000, description: "Bank transfer" });

    expect((await getBalance(p.partnerId!, "TND")).balanceCents).toBe(100_000);
    expect(await prisma.ledgerEntry.count({ where: { partnerId: p.partnerId! } })).toBe(3);
    await expect(reverseEntry(admin, wrong.id, "again")).rejects.toMatchObject({ code: "already_reversed" });
  });

  it("reservation charges are reversed through cancellation only", async () => {
    const p = await makePartner("ChargeRev", 100_000, admin);
    const b = await requestBooking(p, hotelRequest());
    await approveBooking(admin, b.reference);
    const charge = await prisma.ledgerEntry.findFirstOrThrow({ where: { partnerId: p.partnerId!, type: "BOOKING_CHARGE" } });
    await expect(reverseEntry(admin, charge.id, "oops")).rejects.toMatchObject({ code: "use_cancellation" });
  });

  it("partners cannot write the ledger", async () => {
    const p = await makePartner("NoWrite", 0, admin);
    await expect(recordManualEntry(p, p.partnerId!, { type: "DEPOSIT", amountCents: 100, description: "free money" })).rejects.toThrow(/Missing permission/);
  });
});
