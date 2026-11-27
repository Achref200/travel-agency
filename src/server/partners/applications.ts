import "server-only";
import { resolveMx } from "node:dns/promises";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/config/site";
import { partnerCode, randomToken, sha256 } from "@/server/codes";
import { audit } from "@/server/audit";
import { DomainError, TX_OPTIONS, withUniqueCode } from "@/server/db";
import { sendEmail } from "@/server/email/send";
import {
  applicationReceivedAdminEmail,
  applicationRejectedEmail,
  applicationVerifyEmail,
  partnerWelcomeEmail,
} from "@/server/email/templates";
import { notifyAdmins } from "@/server/notifications";
import { assertCan, type Actor } from "@/server/auth/permissions";
import { issueUserToken, passwordLink, tokenTtlHours } from "@/server/auth/tokens";

export const BUSINESS_TYPES = ["travel_agency", "tour_operator", "hotel", "corporate", "freelance", "other"] as const;
export const MONTHLY_VOLUMES = ["lt_5k", "5k_20k", "20k_50k", "gt_50k"] as const;

const text = (max: number) => z.string().trim().max(max);

export const applicationSchema = z.object({
  fullName: text(120).min(2),
  companyName: text(160).min(2),
  email: z.string().trim().toLowerCase().email().max(160),
  phone: text(40).regex(/^\+?[0-9 ()-]{7,}$/, "Enter an international phone number"),
  country: text(80).min(2),
  city: text(80).min(2),
  businessType: z.enum(BUSINESS_TYPES),
  website: z.union([z.literal(""), text(200).url()]).optional(),
  registrationNumber: text(80).optional(),
  monthlyVolume: z.union([z.literal(""), z.enum(MONTHLY_VOLUMES)]).optional(),
  message: text(2000).optional(),
  acceptTerms: z.literal(true, { message: "You must accept the partner terms" }),
  locale: z.string().max(5).optional(),
  /** Honeypot. */
  company_site: z.string().max(0).optional(),
});

export type ApplicationInput = z.infer<typeof applicationSchema>;

const VERIFY_TTL_MS = 48 * 3_600_000;

/**
 * Can this domain receive mail at all? Catches typos like gmial.con before we
 * send anything. Real ownership is proven by the confirmation link; this only
 * fails closed on a definitive "no such domain / no MX", and fails open on a
 * DNS timeout so an outage never blocks a genuine applicant.
 */
export async function emailDomainAcceptsMail(email: string): Promise<boolean> {
  const domain = email.split("@")[1];
  if (!domain) return false;
  try {
    const records = await Promise.race([
      resolveMx(domain),
      new Promise<never>((_, reject) => setTimeout(() => reject(Object.assign(new Error("timeout"), { code: "ETIMEOUT" })), 4_000)),
    ]);
    return records.some((r) => r.exchange && r.exchange !== ".");
  } catch (error) {
    const code = (error as { code?: string }).code;
    return !(code === "ENOTFOUND" || code === "ENODATA" || code === "ESERVFAIL" || code === "EBADNAME");
  }
}

export type SubmitResult = { ok: true } | { ok: false; field?: keyof ApplicationInput; error: string };

/**
 * Record an application and email a confirmation link. The response is the
 * same whether or not the email already has an account or a pending request,
 * so the form cannot be used to probe who is a partner.
 */
export async function submitApplication(input: ApplicationInput, ip: string | null): Promise<SubmitResult> {
  if (input.company_site) return { ok: true };

  if (!(await emailDomainAcceptsMail(input.email))) {
    return { ok: false, field: "email", error: "This email domain cannot receive mail. Check the address." };
  }

  const [existingUser, pending] = await Promise.all([
    prisma.user.findUnique({ where: { email: input.email }, select: { id: true } }),
    prisma.partnerApplication.findFirst({
      where: { email: input.email, status: { in: ["EMAIL_UNVERIFIED", "PENDING_REVIEW"] } },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  if (existingUser || pending?.status === "PENDING_REVIEW") return { ok: true };

  const token = randomToken();
  const data = {
    fullName: input.fullName,
    companyName: input.companyName,
    email: input.email,
    phone: input.phone,
    country: input.country,
    city: input.city,
    businessType: input.businessType,
    website: input.website || null,
    registrationNumber: input.registrationNumber || null,
    monthlyVolume: input.monthlyVolume || null,
    message: input.message || null,
    locale: input.locale ?? "en",
    emailTokenHash: sha256(token),
    emailTokenExpiresAt: new Date(Date.now() + VERIFY_TTL_MS),
    ip,
  };

  // Re-submitting before confirming refreshes the same request.
  const application = pending
    ? await prisma.partnerApplication.update({ where: { id: pending.id }, data })
    : await prisma.partnerApplication.create({ data });

  const link = absoluteUrl(`/${data.locale}/partners/verify?token=${encodeURIComponent(token)}`);
  await sendEmail(applicationVerifyEmail(application.email, application.fullName, link));
  await audit({ actor: null, action: "application.submitted", entity: "PartnerApplication", entityId: application.id, ip });
  return { ok: true };
}

export type VerifyResult = "verified" | "already" | "invalid";

export async function verifyApplicationEmail(token: string): Promise<VerifyResult> {
  if (!token) return "invalid";
  const application = await prisma.partnerApplication.findUnique({ where: { emailTokenHash: sha256(token) } });
  if (!application) return "invalid";
  if (application.status !== "EMAIL_UNVERIFIED") return "already";
  if (!application.emailTokenExpiresAt || application.emailTokenExpiresAt <= new Date()) return "invalid";

  const { count } = await prisma.partnerApplication.updateMany({
    where: { id: application.id, status: "EMAIL_UNVERIFIED" },
    data: { status: "PENDING_REVIEW", emailVerifiedAt: new Date(), emailTokenHash: null, emailTokenExpiresAt: null },
  });
  if (count !== 1) return "already";

  await notifyAdmins({
    kind: "application.new",
    title: `New partner application: ${application.companyName}`,
    body: `${application.fullName} · ${application.city}, ${application.country}`,
    href: `/admin/partners/applications/${application.id}`,
  });
  await sendEmail(applicationReceivedAdminEmail(application));
  await audit({ actor: null, action: "application.email_verified", entity: "PartnerApplication", entityId: application.id });
  return "verified";
}

export type ApprovalResult = { partnerId: string; emailSent: boolean };

/**
 * Approve: create the partner account (no password) and email a single-use
 * set-password link. A password is never generated or sent by email.
 */
export async function approveApplication(actor: Actor, applicationId: string): Promise<ApprovalResult> {
  assertCan(actor, "partners.manage");

  const { partner, user } = await prisma.$transaction(async (tx) => {
    const application = await tx.partnerApplication.findUnique({ where: { id: applicationId } });
    if (!application) throw new DomainError("not_found", "Application not found.");

    const claimed = await tx.partnerApplication.updateMany({
      where: { id: applicationId, status: "PENDING_REVIEW" },
      data: { status: "APPROVED", reviewedAt: new Date(), reviewedById: actor.userId },
    });
    if (claimed.count !== 1) throw new DomainError("not_pending", "This application is not waiting for review.");

    if (await tx.user.findUnique({ where: { email: application.email }, select: { id: true } })) {
      throw new DomainError("email_taken", "An account with this email already exists.");
    }

    const user = await tx.user.create({
      data: { email: application.email, name: application.fullName, role: "PARTNER" },
    });
    const partner = await withUniqueCode(() =>
      tx.partner.create({
        data: {
          userId: user.id,
          code: partnerCode(),
          companyName: application.companyName,
          contactName: application.fullName,
          phone: application.phone,
          country: application.country,
          city: application.city,
          businessType: application.businessType,
          website: application.website,
          registrationNumber: application.registrationNumber,
        },
      }),
    );
    await tx.partnerApplication.update({ where: { id: applicationId }, data: { partnerId: partner.id } });
    await audit(
      { actor, action: "application.approved", entity: "PartnerApplication", entityId: applicationId, data: { partnerId: partner.id, partnerCode: partner.code } },
      tx,
    );
    return { partner, user };
  }, TX_OPTIONS);

  const emailSent = await sendActivationEmail(user.id, user.email, user.name);
  return { partnerId: partner.id, emailSent };
}

export async function sendActivationEmail(userId: string, email: string, name: string): Promise<boolean> {
  const token = await issueUserToken(userId, "SET_PASSWORD");
  const result = await sendEmail(partnerWelcomeEmail(email, name, passwordLink(token), tokenTtlHours("SET_PASSWORD")));
  return result.ok;
}

export async function rejectApplication(actor: Actor, applicationId: string, reason: string | null): Promise<void> {
  assertCan(actor, "partners.manage");
  const cleanReason = reason?.trim().slice(0, 1000) || null;

  const { count } = await prisma.partnerApplication.updateMany({
    where: { id: applicationId, status: { in: ["PENDING_REVIEW", "EMAIL_UNVERIFIED"] } },
    data: { status: "REJECTED", reviewedAt: new Date(), reviewedById: actor.userId, rejectionReason: cleanReason, emailTokenHash: null },
  });
  if (count !== 1) throw new DomainError("not_pending", "This application was already decided.");

  const application = await prisma.partnerApplication.findUniqueOrThrow({ where: { id: applicationId } });
  // Only verified addresses get mail — an unverified one may not be the applicant's.
  if (application.emailVerifiedAt) {
    await sendEmail(applicationRejectedEmail(application.email, application.fullName, cleanReason));
  }
  await audit({ actor, action: "application.rejected", entity: "PartnerApplication", entityId: applicationId, data: { reason: cleanReason } });
}
