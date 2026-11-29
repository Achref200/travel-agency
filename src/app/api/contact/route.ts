import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { contactSchema } from "@/lib/validation";
import { whatsappLink } from "@/config/site";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { sendEmail } from "@/server/email/send";
import { contactAutoReplyEmail } from "@/server/email/templates";
import { notifyBackOffice } from "@/server/notifications";
import {
  buildContactLeadText,
  notifyContactLead,
} from "@/lib/lead-notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The auto-reply goes to whatever address is typed in, so the form must not
 * become a way to send mail through our mailbox: a few messages per address
 * and per IP, and the reply never repeats what the visitor wrote.
 */
const PER_IP = { limit: 5, windowMs: 60 * 60_000 };
const PER_EMAIL = { limit: 3, windowMs: 24 * 60 * 60_000 };

/** A name is quoted back only when it looks like one (no links or markup). */
function safeName(name: string): string {
  const trimmed = name.trim();
  return /^[\p{L}\p{M}' .-]{1,60}$/u.test(trimmed) ? trimmed : "";
}

export async function POST(req: Request) {
  if (!rateLimit(`contact:ip:${clientIp(req)}`, PER_IP.limit, PER_IP.windowMs).ok) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "validation", issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const data = parsed.data;

  // Honeypot triggered → silently accept without persisting.
  if (data.company) {
    return NextResponse.json({ ok: true });
  }

  try {
    await prisma.contactMessage.create({
      data: {
        name: data.name,
        email: data.email,
        phone: data.phone || null,
        subject: data.subject || null,
        message: data.message,
        locale: data.locale ?? "en",
      },
    });
  } catch (error) {
    console.error("contact_create_failed", error);
    return NextResponse.json({ ok: false, error: "server" }, { status: 500 });
  }

  // Acknowledge the sender (once a day per address) and tell the desk in the panel.
  if (rateLimit(`contact:email:${data.email.toLowerCase()}`, PER_EMAIL.limit, PER_EMAIL.windowMs).ok) {
    await sendEmail(contactAutoReplyEmail(data.email, safeName(data.name), data.locale ?? "en"));
  }
  await notifyBackOffice({
    kind: "contact.new",
    title: `New message from ${safeName(data.name) || data.email}`,
    body: (data.subject || data.message).slice(0, 140),
    href: "/admin/messages",
  }, undefined, { skipOpsInbox: true }).catch((error) => console.error("contact_notify_failed", error));

  const contactLead = {
    name: data.name,
    email: data.email,
    phone: data.phone || null,
    subject: data.subject || null,
    message: data.message,
  };
  const notifications = await notifyContactLead(contactLead);
  if (!notifications.ok) {
    console.error("contact_notification_incomplete", {
      whatsapp: notifications.whatsapp,
      email: notifications.email,
    });
  }

  return NextResponse.json(
    {
      ok: true,
      whatsappUrl: whatsappLink(buildContactLeadText(contactLead)),
      notifications: {
        whatsapp: notifications.whatsapp.status,
        email: notifications.email.status,
      },
    },
    { status: 201 },
  );
}
