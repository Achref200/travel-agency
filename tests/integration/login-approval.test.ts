import { beforeAll, describe, expect, it } from "vitest";
import { createHash, randomBytes } from "node:crypto";
import { sessionState } from "@/server/auth/approval-time";
import { announceSignInRequest, approveSignIn, listSignInRequests, pendingSignInCount, refuseSignIn } from "@/server/auth/login-approval";
import { makeAdmin, makePartner, prisma, resetOperationalData } from "./helpers";
import type { Actor } from "@/server/auth/permissions";

let admin: Actor;
let partner: Actor;

/** A waiting partner sign-in, as `startSession` creates it (15 minutes to answer). */
async function pendingSession(userId: string, minutesLeft = 15) {
  return prisma.session.create({
    data: {
      userId,
      tokenHash: createHash("sha256").update(randomBytes(16)).digest("hex"),
      expiresAt: new Date(Date.now() + minutesLeft * 60_000),
      ip: "196.203.0.1",
      userAgent: "Mozilla/5.0 (Windows NT 10.0) Chrome/130",
    },
  });
}

beforeAll(async () => {
  await resetOperationalData();
  admin = await makeAdmin();
  partner = await makePartner("Approval", 0, admin);
});

describe("partner sign-in approval", () => {
  it("a new sign-in waits, tells the admins, and counts only once approved", async () => {
    const s = await pendingSession(partner.userId);
    expect(sessionState(s, true, new Date())).toBe("pending");
    await announceSignInRequest(s.id);
    expect(await prisma.notification.count({ where: { userId: admin.userId, kind: "login.requested" } })).toBe(1);
    expect(await pendingSignInCount()).toBe(1);

    const { until } = await approveSignIn(admin, s.id);
    const approved = await prisma.session.findUniqueOrThrow({ where: { id: s.id } });
    expect(approved).toMatchObject({ approvedById: admin.userId, deniedAt: null });
    expect(approved.expiresAt.getTime()).toBe(until.getTime());
    expect(sessionState(approved, true, new Date())).toBe("active");
    expect(await pendingSignInCount()).toBe(0);
    expect(await prisma.auditLog.count({ where: { action: "auth.login_approved", entityId: s.id } })).toBe(1);
  });

  it("cannot approve twice, nor a refused or expired request", async () => {
    const answered = (await listSignInRequests(admin)).recent[0];
    await expect(approveSignIn(admin, answered.id)).rejects.toThrow(/no longer waiting/);

    const refused = await pendingSession(partner.userId);
    await refuseSignIn(admin, refused.id);
    const row = await prisma.session.findUniqueOrThrow({ where: { id: refused.id } });
    expect(sessionState(row, true, new Date())).toBe("denied");
    await expect(approveSignIn(admin, refused.id)).rejects.toThrow(/no longer waiting/);

    const expired = await pendingSession(partner.userId, -1);
    await expect(approveSignIn(admin, expired.id)).rejects.toThrow(/no longer waiting/);
  });

  it("an admin can end an approved session early", async () => {
    const s = await pendingSession(partner.userId);
    await approveSignIn(admin, s.id);
    await refuseSignIn(admin, s.id);
    const row = await prisma.session.findUniqueOrThrow({ where: { id: s.id } });
    expect(sessionState(row, true, new Date())).not.toBe("active");
  });

  it("only admins answer sign-in requests", async () => {
    const s = await pendingSession(partner.userId);
    await expect(approveSignIn(partner, s.id)).rejects.toThrow();
    await expect(listSignInRequests(partner)).rejects.toThrow();
  });
});
