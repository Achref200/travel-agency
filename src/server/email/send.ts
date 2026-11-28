import "server-only";
import { prisma } from "@/lib/prisma";
import { siteConfig } from "@/config/site";
import { renderEmail, type EmailContent } from "./layout";
import { activeTransport, transmit } from "./transport";

export type Attachment = { filename: string; content: Buffer };

export type OutgoingEmail = {
  to: string;
  subject: string;
  /** Template id, recorded in the email log. */
  template: string;
  content: EmailContent;
  attachments?: Attachment[];
  replyTo?: string;
};

export type SendResult = { ok: boolean; status: "SENT" | "FAILED" | "LOGGED"; error?: string };

export function emailProviderConfigured(): boolean {
  return activeTransport() !== "none";
}

/** Business inbox that receives operational alerts and partners' replies. */
export const OPERATIONS_INBOX = siteConfig.contact.email;

/**
 * Send through the configured transport (Hostinger SMTP in production, see
 * ./transport). With none configured (local, pre-prod) the message is only
 * recorded — with its HTML, viewable under Admin → Sent emails — so every
 * flow can be exercised end to end without mailing real people.
 *
 * Never throws: a mail outage must not roll back a booking decision. Callers
 * get the result and surface failures to the admin.
 */
export async function sendEmail(mail: OutgoingEmail): Promise<SendResult> {
  const { html, text } = renderEmail(mail.content);

  let result: SendResult;
  let providerId: string | null = null;

  if (activeTransport() === "none") {
    result = { ok: true, status: "LOGGED" };
    if (process.env.NODE_ENV !== "test") {
      console.info(`[email:logged] ${mail.template} → ${mail.to}: ${mail.subject}`);
    }
  } else {
    const sent = await transmit({ to: mail.to, subject: mail.subject, html, text, replyTo: mail.replyTo, attachments: mail.attachments });
    if (sent.ok) {
      providerId = sent.id;
      result = { ok: true, status: "SENT" };
    } else {
      result = { ok: false, status: "FAILED", error: sent.error };
      console.error("[email:failed]", mail.template, mail.to, sent.error);
    }
  }

  await prisma.emailLog
    .create({
      data: {
        to: mail.to,
        subject: mail.subject,
        template: mail.template,
        status: result.status,
        providerId,
        error: result.error ?? null,
        // Links in these emails are credentials: keep the body only when it
        // was never actually delivered anywhere.
        previewHtml: result.status === "LOGGED" ? html : null,
      },
    })
    .catch((error) => console.error("[email:log_failed]", error));

  return result;
}
