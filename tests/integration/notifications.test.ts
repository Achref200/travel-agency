import { beforeAll, describe, expect, it } from "vitest";
import { approveBooking, cancelBooking, requestBooking } from "@/server/bookings";
import { redeemVoucher } from "@/server/vouchers/vouchers";
import { messageDesk } from "@/server/desk-messages";
import { OPERATIONS_INBOX } from "@/server/email/send";
import { hashPassword } from "@/server/auth/password";
import { clearBlackouts, hotelRequest, makeAdmin, makePartner, prisma, resetOperationalData } from "./helpers";
import type { Actor } from "@/server/auth/permissions";

let admin: Actor;
let partner: Actor;
const mails = (to: string, template: string) => prisma.emailLog.count({ where: { to, template } });

beforeAll(async () => {
  await resetOperationalData();
  await clearBlackouts();
  admin = await makeAdmin("ops@marwen.test");
  // A desk account that uses the business inbox itself.
  await prisma.user.create({ data: { email: OPERATIONS_INBOX, name: "Desk", role: "ADMIN", passwordHash: hashPassword("Desk pass 2027") } });
  partner = await makePartner("Notify", 100_000, admin);
});

describe("in-app notifications are also emailed, without duplicates", () => {
  it("new accounts start in light mode with email copies on", async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: partner.userId } });
    expect(user.theme).toBe("LIGHT");
    expect(user.emailNotifications).toBe(true);
  });

  it("a new request: each admin gets a copy, the business inbox only its detailed email", async () => {
    await requestBooking(partner, hotelRequest());
    expect(await mails("ops@marwen.test", "notify.booking.requested")).toBe(1);
    expect(await mails(OPERATIONS_INBOX, "notify.booking.requested")).toBe(0);
    expect(await mails(OPERATIONS_INBOX, "booking.requested.admin")).toBe(1);
  });

  it("a confirmation: the partner gets the voucher email, not a second copy", async () => {
    const b = await prisma.partnerBooking.findFirstOrThrow({ where: { partnerId: partner.partnerId! }, orderBy: { createdAt: "desc" } });
    await approveBooking(admin, b.reference);
    expect(await mails(partner.email, "booking.approved")).toBe(1);
    expect(await mails(partner.email, "notify.booking.approved")).toBe(0);
  });

  it("a voucher used at check-in: the partner is told by email (no other email exists)", async () => {
    const voucher = await prisma.voucher.findFirstOrThrow({ where: { booking: { partnerId: partner.partnerId! } } });
    expect((await redeemVoucher(admin, voucher.code, null)).ok).toBe(true);
    expect(await mails(partner.email, "notify.voucher.redeemed")).toBe(1);
  });

  it("a withdrawn request: admins get the copy once the change is saved", async () => {
    const b = await requestBooking(partner, hotelRequest({ startDate: hotelRequest().startDate.replace(/\d\d$/, (d) => String(Math.min(Number(d) + 1, 28)).padStart(2, "0")) }));
    await cancelBooking(partner, b.reference, null);
    expect(await mails("ops@marwen.test", "notify.booking.withdrawn")).toBe(1);
  });

  it("switching email copies off keeps notifications in the panel only", async () => {
    await prisma.user.update({ where: { email: "ops@marwen.test" }, data: { emailNotifications: false } });
    try {
      const notesBefore = await prisma.notification.count({ where: { userId: admin.userId, kind: "booking.requested" } });
      const mailsBefore = await prisma.emailLog.count({ where: { to: "ops@marwen.test" } });
      await requestBooking(partner, hotelRequest());
      expect(await prisma.emailLog.count({ where: { to: "ops@marwen.test" } })).toBe(mailsBefore);
      expect(await prisma.notification.count({ where: { userId: admin.userId, kind: "booking.requested" } })).toBe(notesBefore + 1);
    } finally {
      await prisma.user.update({ where: { email: "ops@marwen.test" }, data: { emailNotifications: true } });
    }
  });
});

describe("partners message the desk by email", () => {
  it("lands in Messages and the inbox, and alerts the desk", async () => {
    const b = await prisma.partnerBooking.findFirstOrThrow({ where: { partnerId: partner.partnerId! } });
    await messageDesk(partner, { subject: "Late arrival", message: "Our guests land at 23:40, please keep the room.", reference: b.reference });
    const row = await prisma.contactMessage.findFirstOrThrow({ where: { email: partner.email } });
    expect(row.subject).toContain(b.reference);
    expect(await mails(OPERATIONS_INBOX, "partner.message")).toBe(1);
    expect(await mails("ops@marwen.test", "notify.partner.message")).toBe(1);
    expect(await prisma.notification.count({ where: { kind: "partner.message" } })).toBe(2);
  });

  it("refuses a reservation reference from another partner", async () => {
    const other = await makePartner("Other", 0, admin);
    const b = await prisma.partnerBooking.findFirstOrThrow({ where: { partnerId: partner.partnerId! } });
    await expect(messageDesk(other, { subject: "Peek", message: "Is this reservation yours?", reference: b.reference })).rejects.toMatchObject({ code: "not_found" });
  });
});
