import "server-only";
import { prisma } from "@/lib/prisma";
import { siteConfig } from "@/config/site";
import { renderEmail, type EmailContent } from "./layout";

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
  return Boolean(process.env.RESEND_API_KEY);
}

/** Business inbox that receives operational alerts. */
export const OPERATIONS_INBOX = siteConfig.contact.email;

/**
 * Send through Resend when configured. Without a key (local, pre-prod) the
 * message is only recorded — with its HTML, viewable under Admin → Mailbox —
 * so every flow can be exercised end to end without mailing real people.
 *
 * Never throws: a mail outage must not roll back a booking decision. Callers
 * get the result and surface failures to the admin.
 */
export async function sendEmail(mail: OutgoingEmail): Promise<SendResult> {
  const { html, text } = renderEmail(mail.content);
  const apiKey = process.env.RESEND_API_KEY;

  let result: SendResult;
  let providerId: string | null = null;

  if (!apiKey) {
    result = { ok: true, status: "LOGGED" };
    if (process.env.NODE_ENV !== "test") {
      console.info(`[email:logged] ${mail.template} → ${mail.to}: ${mail.subject}`);
    }
  } else {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: process.env.NOTIFICATION_EMAIL_FROM ?? `${siteConfig.name} <${siteConfig.contact.email}>`,
          to: [mail.to],
          subject: mail.subject,
          html,
          text,
          reply_to: mail.replyTo ?? siteConfig.contact.email,
          attachments: mail.attachments?.map((a) => ({
            filename: a.filename,
            content: a.content.toString("base64"),
          })),
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const body = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
      if (!response.ok) throw new Error(body.message ?? `HTTP ${response.status}`);
      providerId = body.id ?? null;
      result = { ok: true, status: "SENT" };
    } catch (error) {
      result = {
        ok: false,
        status: "FAILED",
        error: error instanceof Error ? error.message : "Unknown email error",
      };
      console.error("[email:failed]", mail.template, mail.to, result.error);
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
