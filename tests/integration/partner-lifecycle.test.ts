import { beforeAll, describe, expect, it, vi } from "vitest";

// DNS is the only network call in these flows; pretend every domain has MX
// records except the deliberately broken one.
vi.mock("node:dns/promises", () => ({
  resolveMx: vi.fn(async (domain: string) => {
    if (domain === "no-mail.invalid") throw Object.assign(new Error("nx"), { code: "ENOTFOUND" });
    return [{ exchange: `mx.${domain}`, priority: 10 }];
  }),
}));

import { approveApplication, rejectApplication, submitApplication, verifyApplicationEmail } from "@/server/partners/applications";
import { setPasswordWithToken, verifyLogin } from "@/server/auth/accounts";
import { linkFromLatestEmail, makeAdmin, prisma, resetOperationalData } from "./helpers";
import type { Actor } from "@/server/auth/permissions";

const application = (email: string) => ({
  fullName: "Achref Ben Ali",
  companyName: "Achref Voyages",
  email,
  phone: "+216 20 000 000",
  country: "Tunisia",
  city: "Sousse",
  businessType: "travel_agency" as const,
  acceptTerms: true as const,
  locale: "fr",
});

let admin: Actor;

beforeAll(async () => {
  await resetOperationalData();
  admin = await makeAdmin();
});

describe("partner application → account", () => {
  it("refuses a domain that cannot receive mail, before anything is stored", async () => {
    const result = await submitApplication(application("someone@no-mail.invalid"), null);
    expect(result).toMatchObject({ ok: false, field: "email" });
    expect(await prisma.partnerApplication.count()).toBe(0);
  });

  it("goes from application to a working login, with a single-use password link", async () => {
    const email = "achref@voyages.test";
    expect(await submitApplication(application(email), "203.0.113.9")).toEqual({ ok: true, outcome: "verification_sent" });

    const app = await prisma.partnerApplication.findFirstOrThrow({ where: { email } });
    expect(app.status).toBe("EMAIL_UNVERIFIED");
    // Unverified requests are not shown to Marwen yet.
    expect(await prisma.notification.count()).toBe(0);

    const verifyToken = await linkFromLatestEmail(email, "application.verify", "token");
    expect(await verifyApplicationEmail(verifyToken)).toBe("verified");
    expect(await verifyApplicationEmail(verifyToken)).toBe("invalid"); // token cleared after use
    expect((await prisma.partnerApplication.findUniqueOrThrow({ where: { id: app.id } })).status).toBe("PENDING_REVIEW");
    expect(await prisma.notification.count({ where: { userId: admin.userId, kind: "application.new" } })).toBe(1);
    expect(await prisma.emailLog.count({ where: { template: "application.admin" } })).toBe(1);
    // The applicant is told the application is in review — once, even though the link was used twice.
    expect(await prisma.emailLog.count({ where: { to: email, template: "application.received" } })).toBe(1);

    const { partnerId, emailSent } = await approveApplication(admin, app.id);
    expect(emailSent).toBe(true);
    const partner = await prisma.partner.findUniqueOrThrow({ where: { id: partnerId }, include: { user: true } });
    expect(partner.user.role).toBe("PARTNER");
    expect(partner.user.passwordHash).toBeNull(); // no password exists until the partner sets one

    const welcome = await prisma.emailLog.findFirstOrThrow({ where: { to: email, template: "partner.welcome" } });
    expect(welcome.previewHtml).not.toMatch(/password:\s*\S/i);

    const setToken = await linkFromLatestEmail(email, "partner.welcome", "token");
    expect(await setPasswordWithToken(setToken, "short")).toMatchObject({ ok: false });
    expect(await setPasswordWithToken(setToken, "Istanbul trips 2027")).toMatchObject({ ok: true });
    expect(await setPasswordWithToken(setToken, "Another pass 2028")).toMatchObject({ ok: false }); // single use

    expect(await verifyLogin(email, "Istanbul trips 2027", "PARTNER", null)).toMatchObject({ ok: true });
    expect(await verifyLogin(email, "wrong password 1", "PARTNER", null)).toEqual({ ok: false, error: "invalid" });
    // A partner cannot use the admin portal.
    expect(await verifyLogin(email, "Istanbul trips 2027", "ADMIN", null)).toEqual({ ok: false, error: "invalid" });
  });

  it("cannot approve the same application twice", async () => {
    const app = await prisma.partnerApplication.findFirstOrThrow({ where: { email: "achref@voyages.test" } });
    await expect(approveApplication(admin, app.id)).rejects.toThrow(/not waiting for review/);
  });

  it("an existing partner who applies again is told by email to sign in, not given a new application", async () => {
    const before = await prisma.partnerApplication.count();
    expect(await submitApplication(application("achref@voyages.test"), null)).toEqual({ ok: true, outcome: "account_exists" });
    expect(await prisma.partnerApplication.count()).toBe(before);
    const mail = await prisma.emailLog.findFirstOrThrow({ where: { to: "achref@voyages.test", template: "application.account_exists" } });
    expect(mail.previewHtml).toContain("/partner/login");
    expect(mail.previewHtml).toContain("/partner/forgot-password");
  });

  it("re-submitting before confirming refreshes the same request and sends a new link", async () => {
    await submitApplication(application("twice@voyages.test"), null);
    expect(await submitApplication({ ...application("twice@voyages.test"), city: "Tunis" }, null)).toEqual({ ok: true, outcome: "verification_resent" });
    const rows = await prisma.partnerApplication.findMany({ where: { email: "twice@voyages.test" } });
    expect(rows).toHaveLength(1);
    expect(rows[0].city).toBe("Tunis");
    expect(await prisma.emailLog.count({ where: { to: "twice@voyages.test", template: "application.verify" } })).toBe(2);
  });

  it("applying again while under review sends a status email and changes nothing", async () => {
    const email = "pending@voyages.test";
    await submitApplication(application(email), null);
    await verifyApplicationEmail(await linkFromLatestEmail(email, "application.verify", "token"));
    const reviewed = await prisma.partnerApplication.findFirstOrThrow({ where: { email } });

    expect(await submitApplication({ ...application(email), city: "Monastir" }, null)).toEqual({ ok: true, outcome: "already_pending" });
    const after = await prisma.partnerApplication.findFirstOrThrow({ where: { email } });
    expect(after).toMatchObject({ status: "PENDING_REVIEW", city: reviewed.city });
    expect(await prisma.emailLog.count({ where: { to: email, template: "application.already_pending" } })).toBe(1);
  });

  it("does not let the form flood an inbox with status emails", async () => {
    const email = "flood@voyages.test";
    await submitApplication(application(email), null);
    await verifyApplicationEmail(await linkFromLatestEmail(email, "application.verify", "token"));
    const outcomes = [];
    for (let i = 0; i < 5; i++) outcomes.push((await submitApplication(application(email), null)) as { outcome: string });
    expect(outcomes.map((o) => o.outcome)).toEqual(["already_pending", "already_pending", "already_pending", "throttled", "throttled"]);
    expect(await prisma.emailLog.count({ where: { to: email, template: "application.already_pending" } })).toBe(3);
  });

  it("a rejected applicant can apply again", async () => {
    const email = "again@voyages.test";
    await submitApplication(application(email), null);
    await verifyApplicationEmail(await linkFromLatestEmail(email, "application.verify", "token"));
    const first = await prisma.partnerApplication.findFirstOrThrow({ where: { email } });
    await rejectApplication(admin, first.id, "Missing registration number");
    expect(await submitApplication(application(email), null)).toEqual({ ok: true, outcome: "verification_sent" });
    expect(await prisma.partnerApplication.count({ where: { email } })).toBe(2);
  });

  it("rejection with a reason emails the applicant once verified", async () => {
    const email = "reject@voyages.test";
    await submitApplication(application(email), null);
    await verifyApplicationEmail(await linkFromLatestEmail(email, "application.verify", "token"));
    const app = await prisma.partnerApplication.findFirstOrThrow({ where: { email } });

    await rejectApplication(admin, app.id, "Company registration could not be verified.");
    const mail = await prisma.emailLog.findFirstOrThrow({ where: { to: email, template: "application.rejected" } });
    expect(mail.previewHtml).toContain("Company registration could not be verified.");
    expect(await prisma.user.count({ where: { email } })).toBe(0);
  });

  it("partners cannot approve applications", async () => {
    const partnerActor: Actor = { ...admin, role: "PARTNER", partnerId: "x" };
    await expect(approveApplication(partnerActor, "any")).rejects.toThrow(/Missing permission/);
  });
});

describe("legacy admin", () => {
  it("an admin migrated from AdminUser signs in with the old hash", async () => {
    // The exact format the old lib/auth.ts produced, inserted as the migration copies it.
    const { scryptSync } = await import("node:crypto");
    const salt = "a".repeat(32);
    const hash = `${salt}:${scryptSync("OldAdmin!pass1", salt, 64).toString("hex")}`;
    await prisma.user.create({ data: { email: "legacy@marwen.test", name: "Administrator", role: "ADMIN", passwordHash: hash } });
    expect(await verifyLogin("Legacy@Marwen.test", "OldAdmin!pass1", "ADMIN", null)).toMatchObject({ ok: true });
  });
});
