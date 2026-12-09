import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { assertCan, type Actor } from "@/server/auth/permissions";
import { DomainError } from "@/server/db";
import { OPERATIONS_INBOX, sendEmail } from "@/server/email/send";
import { partnerMessageEmail } from "@/server/email/templates";
import { notifyBackOffice } from "@/server/notifications";
import { audit } from "@/server/audit";

/**
 * A partner writes to the Marwen desk from the partner space. Email is the
 * conversation: the message lands in Admin → Messages and the desk's bell,
 * and is emailed to the business inbox with Reply-To set to the partner, so
 * replying from the mailbox answers them directly and the thread continues
 * in both mailboxes.
 */
export const deskMessageSchema = z.object({
  subject: z.string().trim().min(3, "Add a subject").max(150),
  message: z.string().trim().min(10, "Write a few words").max(4000),
  reference: z
    .string()
    .trim()
    .max(20)
    .optional()
    .transform((v) => v || null),
});

export async function messageDesk(actor: Actor, input: z.input<typeof deskMessageSchema>) {
  assertCan(actor, "desk.message");
  if (!actor.partnerId) throw new DomainError("not_partner", "Only partner accounts can message the desk.");
  const data = deskMessageSchema.parse(input);
  if (!rateLimit(`desk-message:${actor.partnerId}`, 10, 60 * 60_000).ok) {
    throw new DomainError("rate_limited", "You have sent several messages in the last hour. The desk will reply by email; for anything urgent, write “Urgent” in the subject.");
  }
  // A reference must be one of the partner's own reservations.
  if (data.reference) {
    const own = await prisma.partnerBooking.count({ where: { reference: data.reference, partnerId: actor.partnerId } });
    if (!own) throw new DomainError("not_found", "That reservation is not on your account.");
  }

  const subject = `${actor.companyName} (${actor.partnerCode})${data.reference ? ` · ${data.reference}` : ""}: ${data.subject}`;
  const row = await prisma.contactMessage.create({
    data: { name: `${actor.name} — ${actor.companyName}`, email: actor.email, subject: subject.slice(0, 191), message: data.message, locale: "en" },
  });
  await sendEmail(partnerMessageEmail(OPERATIONS_INBOX, { from: actor.name, company: actor.companyName ?? "", code: actor.partnerCode ?? "", email: actor.email, subject: data.subject, message: data.message, reference: data.reference }));
  await notifyBackOffice(
    { kind: "partner.message", title: `Message from ${actor.companyName}`, body: data.subject, href: "/admin/messages" },
    undefined,
    { skipOpsInbox: true },
  );
  await audit({ actor, action: "partner.message", entity: "ContactMessage", entityId: row.id, data: { reference: data.reference } });
  return row.id;
}
