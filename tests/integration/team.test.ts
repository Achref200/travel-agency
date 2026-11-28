import { beforeAll, describe, expect, it } from "vitest";
import { setPasswordWithToken, verifyLogin } from "@/server/auth/accounts";
import { approveBooking, requestBooking } from "@/server/bookings";
import { recordManualEntry } from "@/server/ledger";
import { approveApplication } from "@/server/partners/applications";
import { inviteMember, setMemberSuspended } from "@/server/team";
import { redeemVoucher } from "@/server/vouchers/vouchers";
import { voucherSignature } from "@/server/vouchers/signature";
import { clearBlackouts, hotelRequest, linkFromLatestEmail, makeAdmin, makePartner, prisma, resetOperationalData } from "./helpers";
import type { Actor } from "@/server/auth/permissions";

let admin: Actor;
let staff: Actor;

beforeAll(async () => {
  await resetOperationalData();
  await clearBlackouts();
  admin = await makeAdmin();
});

describe("team accounts", () => {
  it("an admin invites staff, who choose their own password and sign in to the back office", async () => {
    const { emailSent } = await inviteMember(admin, { name: "Elif Demir", email: "Elif@Marwen.test", role: "STAFF" });
    expect(emailSent).toBe(true);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: "elif@marwen.test" } });
    expect(user).toMatchObject({ role: "STAFF", passwordHash: null });

    const mail = await prisma.emailLog.findFirstOrThrow({ where: { to: "elif@marwen.test", template: "team.invite" } });
    expect(mail.previewHtml).toContain("/admin/set-password?token=");

    const token = await linkFromLatestEmail("elif@marwen.test", "team.invite", "token");
    expect(await setPasswordWithToken(token, "Desk shift 2027 ok")).toMatchObject({ ok: true, user: { role: "STAFF" } });
    expect(await verifyLogin("elif@marwen.test", "Desk shift 2027 ok", ["ADMIN", "STAFF"], null)).toMatchObject({ ok: true });
    // The partner portal does not accept a staff account.
    expect(await verifyLogin("elif@marwen.test", "Desk shift 2027 ok", "PARTNER", null)).toEqual({ ok: false, error: "invalid" });

    staff = { userId: user.id, sessionId: "t", role: "STAFF", email: user.email, name: user.name, partnerId: null, partnerCode: null, companyName: null, theme: "SYSTEM", locale: "en" };
  });

  it("refuses a duplicate email and partner-only actions for staff", async () => {
    await expect(inviteMember(admin, { name: "Again", email: "elif@marwen.test", role: "STAFF" })).rejects.toMatchObject({ code: "email_taken" });
    await expect(inviteMember(staff, { name: "Nope", email: "x@marwen.test", role: "ADMIN" })).rejects.toThrow(/Missing permission/);
  });

  it("staff confirm reservations and scan vouchers, but cannot move money or admit partners", async () => {
    const partner = await makePartner("DeskPartner", 100_000, admin);
    const booking = await requestBooking(partner, hotelRequest());
    const { voucher } = await approveBooking(staff, booking.reference);
    expect(await redeemVoucher(staff, voucher.code, voucherSignature(voucher.id, voucher.nonce))).toMatchObject({ ok: true });

    await expect(recordManualEntry(staff, partner.partnerId!, { type: "DEPOSIT", amountCents: 100, description: "nope" })).rejects.toThrow(/Missing permission/);
    await expect(approveApplication(staff, "any")).rejects.toThrow(/Missing permission/);
  });

  it("protects the last active administrator and the acting account", async () => {
    await expect(setMemberSuspended(admin, admin.userId, true)).rejects.toMatchObject({ code: "self" });
    const other = await makeAdmin("second@marwen.test");
    await setMemberSuspended(admin, other.userId, true);
    // `admin` is now the only active admin; another admin could not suspend them.
    await setMemberSuspended(admin, other.userId, false);
    await setMemberSuspended(other, admin.userId, true);
    await expect(setMemberSuspended(admin, other.userId, true)).rejects.toThrow();
    await expect(setMemberSuspended({ ...staff, role: "ADMIN" }, other.userId, true)).rejects.toMatchObject({ code: "last_admin" });
  });

  it("suspending staff blocks their sign-in", async () => {
    await setMemberSuspended({ ...admin, userId: (await prisma.user.findFirstOrThrow({ where: { email: "second@marwen.test" } })).id }, staff.userId, true);
    expect(await verifyLogin("elif@marwen.test", "Desk shift 2027 ok", ["ADMIN", "STAFF"], null)).toEqual({ ok: false, error: "suspended" });
  });
});
