import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { siteConfig } from "@/config/site";

/**
 * How mail leaves the application. One place decides, in this order:
 *
 *  1. SMTP (Hostinger mailbox) when SMTP_HOST is set — the production choice,
 *     everything stays with the hosting provider.
 *  2. Resend when RESEND_API_KEY is set — kept as an alternative.
 *  3. Nothing configured (local, pre-prod): the caller only logs the message.
 */
export type Transport = "smtp" | "resend" | "none";

export function activeTransport(): Transport {
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD) return "smtp";
  if (process.env.RESEND_API_KEY) return "resend";
  return "none";
}

/** "Marwen Travel <auto-reply@marwentravel.com>" — the sending mailbox. */
export function fromAddress(): string {
  return process.env.EMAIL_FROM ?? process.env.NOTIFICATION_EMAIL_FROM ?? `${siteConfig.name} <${process.env.SMTP_USER ?? siteConfig.contact.email}>`;
}

export type Envelope = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
  attachments?: { filename: string; content: Buffer }[];
};

export type TransmitResult = { ok: true; id: string | null } | { ok: false; error: string };

let smtp: Transporter | null = null;

function smtpTransport(): Transporter {
  if (smtp) return smtp;
  const port = Number(process.env.SMTP_PORT ?? 465);
  // 465 = TLS from the first byte; 587 = STARTTLS (required, never plain).
  const implicitTls = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465;
  smtp = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: implicitTls,
    requireTLS: !implicitTls,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
    // One reused connection: mailbox providers throttle bursts of new ones.
    pool: true,
    maxConnections: 1,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  return smtp;
}

/** Close the pooled SMTP connection (scripts and tests). */
export function closeTransport(): void {
  smtp?.close();
  smtp = null;
}

export async function transmit(mail: Envelope): Promise<TransmitResult> {
  const transport = activeTransport();
  const replyTo = mail.replyTo ?? siteConfig.contact.email;
  try {
    if (transport === "smtp") {
      const info = await smtpTransport().sendMail({
        from: fromAddress(),
        to: mail.to,
        replyTo,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        attachments: mail.attachments?.map((a) => ({ filename: a.filename, content: a.content })),
      });
      if (info.rejected.length > 0) return { ok: false, error: `Rejected by the mail server: ${info.rejected.join(", ")}` };
      return { ok: true, id: info.messageId ?? null };
    }
    if (transport === "resend") {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: fromAddress(),
          to: [mail.to],
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
          reply_to: replyTo,
          attachments: mail.attachments?.map((a) => ({ filename: a.filename, content: a.content.toString("base64") })),
        }),
        signal: AbortSignal.timeout(15_000),
      });
      const body = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
      if (!response.ok) return { ok: false, error: body.message ?? `HTTP ${response.status}` };
      return { ok: true, id: body.id ?? null };
    }
    return { ok: false, error: "No email transport configured" };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Unknown email error" };
  }
}
