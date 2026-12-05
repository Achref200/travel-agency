import type { PartnerBooking } from "@prisma/client";
import { absoluteUrl, siteConfig } from "@/config/site";
import { formatMoney } from "@/server/money";
import { formatDateOnly } from "@/server/availability";
import type { OutgoingEmail } from "./send";
import type { EmailBlock } from "./layout";

const ROOM_LABELS: Record<string, string> = {
  single: "Single",
  couple: "Double",
  triple: "Triple",
  quadruple: "Quadruple",
};

type BookingForMail = Pick<
  PartnerBooking,
  | "reference"
  | "productType"
  | "productName"
  | "roomType"
  | "rooms"
  | "startDate"
  | "endDate"
  | "nights"
  | "adults"
  | "children"
  | "leadGuestName"
  | "leadGuestPhone"
  | "guestNames"
  | "notes"
  | "quotedCents"
  | "finalCents"
  | "currency"
> &
  Partial<Pick<PartnerBooking, "pickupTime" | "flightNumber" | "luggage" | "vehicleName" | "returnDate" | "returnTime">>;

type PartnerForMail = { companyName: string; code: string; contactName: string; email: string; phone: string };

export function bookingRows(b: BookingForMail): EmailBlock {
  const hotel = b.productType === "HOTEL";
  const transfer = b.productType === "TRANSFER";
  return {
    type: "rows",
    rows: [
      ["Reference", b.reference],
      [hotel ? "Hotel" : transfer ? "Route" : "Excursion", b.productName],
      ["Room", hotel && b.roomType ? `${ROOM_LABELS[b.roomType] ?? b.roomType} × ${b.rooms}` : null],
      [hotel ? "Check-in" : transfer ? "Pick-up" : "Date", transfer && b.pickupTime ? `${formatDateOnly(b.startDate)} at ${b.pickupTime}` : formatDateOnly(b.startDate)],
      ["Flight", transfer ? b.flightNumber : null],
      ["Vehicle", transfer ? b.vehicleName : null],
      ["Luggage", transfer && b.luggage ? b.luggage : null],
      ["Return", transfer && b.returnDate ? `${formatDateOnly(b.returnDate)} at ${b.returnTime ?? ""}` : null],
      ["Check-out", b.endDate ? formatDateOnly(b.endDate) : null],
      ["Nights", b.nights === 0 ? "Day use (same day)" : b.nights],
      ["Guests", `${b.adults} adult${b.adults > 1 ? "s" : ""}${b.children ? `, ${b.children} child${b.children > 1 ? "ren" : ""}` : ""}`],
      ["Lead guest", b.leadGuestName],
      ["Guest phone", b.leadGuestPhone],
      ["Other guests", b.guestNames],
      ["Notes", b.notes],
      [b.finalCents != null ? "Price" : "Quoted price", formatMoney(b.finalCents ?? b.quotedCents, b.currency)],
    ],
  };
}

// ── Partner applications ───────────────────────────────────────────────────

export function applicationVerifyEmail(to: string, name: string, link: string): OutgoingEmail {
  return {
    to,
    subject: `Confirm your email — ${siteConfig.name} partner application`,
    template: "application.verify",
    content: {
      preheader: "One click to send your partner application to our team.",
      heading: "Confirm your email address",
      greeting: `Hello ${name},`,
      blocks: [
        { type: "text", text: `Thank you for applying to become a ${siteConfig.name} partner. Please confirm this is your email address — your application reaches our team only after this step.` },
        { type: "button", label: "Confirm my email", href: link },
        { type: "text", text: "The link is valid for 48 hours. If you did not apply, ignore this message and nothing will happen." },
      ],
    },
  };
}

/** Someone applied again while an earlier application is still being reviewed. */
export function applicationAlreadyPendingEmail(to: string, name: string, receivedAt: Date): OutgoingEmail {
  const received = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "Europe/Istanbul" }).format(receivedAt);
  return {
    to,
    subject: `Your ${siteConfig.name} application is already being reviewed`,
    template: "application.already_pending",
    content: {
      preheader: "No need to apply again — your application is with our team.",
      heading: "Your application is already with our team",
      greeting: `Hello ${name},`,
      blocks: [
        { type: "text", text: `We received a new application form for this address, but your application from ${received} is still being reviewed. There is nothing more to do: we will email you as soon as a decision is made, usually within two working days.` },
        { type: "text", text: `Questions in the meantime? Reply to this email or write to ${siteConfig.contact.email}.` },
      ],
    },
  };
}

/** Someone applied with an address that already has a partner account. */
export function accountAlreadyExistsEmail(to: string, name: string): OutgoingEmail {
  return {
    to,
    subject: `You already have a ${siteConfig.name} partner account`,
    template: "application.account_exists",
    content: {
      preheader: "Sign in to your partner space — no new application needed.",
      heading: "You already have a partner account",
      greeting: `Hello ${name},`,
      blocks: [
        { type: "text", text: "We received a partner application for this email address, which already has an account. You do not need to apply again — sign in to your partner space:" },
        { type: "button", label: "Sign in", href: absoluteUrl("/partner/login") },
        { type: "text", text: "Forgotten your password? You can choose a new one here:" },
        { type: "button", label: "Reset my password", href: absoluteUrl("/partner/forgot-password") },
        { type: "note", text: "If you did not fill in this form, you can ignore this email. Nothing changed on your account." },
      ],
    },
  };
}

export function applicationReceivedAdminEmail(app: {
  id: string;
  fullName: string;
  companyName: string;
  email: string;
  phone: string;
  country: string;
  city: string;
  businessType: string;
  website: string | null;
  registrationNumber: string | null;
  monthlyVolume: string | null;
  message: string | null;
}): OutgoingEmail {
  return {
    to: siteConfig.contact.email,
    subject: `New partner application — ${app.companyName}`,
    template: "application.admin",
    replyTo: app.email,
    content: {
      preheader: `${app.fullName} (${app.companyName}) verified their email and is waiting for review.`,
      heading: "New partner application",
      blocks: [
        { type: "text", text: "This applicant confirmed their email address. Review the details and approve or reject the request." },
        {
          type: "rows",
          rows: [
            ["Company", app.companyName],
            ["Contact", app.fullName],
            ["Email", app.email],
            ["Phone", app.phone],
            ["Location", `${app.city}, ${app.country}`],
            ["Business type", app.businessType],
            ["Website", app.website],
            ["Registration no.", app.registrationNumber],
            ["Expected volume", app.monthlyVolume],
            ["Message", app.message],
          ],
        },
        { type: "button", label: "Review application", href: absoluteUrl(`/admin/partners/applications/${app.id}`) },
      ],
    },
  };
}

export function applicationRejectedEmail(to: string, name: string, reason: string | null): OutgoingEmail {
  const blocks: EmailBlock[] = [
    { type: "text", text: `Thank you for your interest in partnering with ${siteConfig.name}. After reviewing your application, we are unable to approve it at this time.` },
  ];
  if (reason) blocks.push({ type: "note", text: reason });
  blocks.push({ type: "text", text: `If you think this is a mistake or your situation changes, reply to this email or write to ${siteConfig.contact.email}.` });
  return {
    to,
    subject: `Your ${siteConfig.name} partner application`,
    template: "application.rejected",
    content: { preheader: "An update on your partner application.", heading: "About your application", greeting: `Hello ${name},`, blocks },
  };
}

export function partnerWelcomeEmail(to: string, name: string, link: string, hours: number): OutgoingEmail {
  return {
    to,
    subject: `Welcome to ${siteConfig.name} — activate your partner account`,
    template: "partner.welcome",
    content: {
      preheader: "Your partner account is approved. Set your password to sign in.",
      heading: "Your partner account is ready",
      greeting: `Hello ${name},`,
      blocks: [
        { type: "text", text: `Good news: your application has been approved. You can now browse ${siteConfig.name} offers, book for your clients and follow your balance in your partner space.` },
        { type: "rows", rows: [["Sign-in email", to], ["Partner space", absoluteUrl("/partner")]] },
        { type: "text", text: "For your security we never send passwords by email. Choose your own password with the link below:" },
        { type: "button", label: "Set my password", href: link },
        { type: "note", text: `This link works once and expires in ${hours} hours. If it expires, use "Forgot password" on the sign-in page.` },
      ],
    },
  };
}

export function staffInviteEmail(to: string, name: string, role: "ADMIN" | "STAFF", link: string, hours: number): OutgoingEmail {
  const what = role === "ADMIN" ? "an administrator account" : "a team account";
  return {
    to,
    subject: `Your ${siteConfig.name} back-office account`,
    template: "team.invite",
    content: {
      preheader: "Set your password to open the Marwen Travel back office.",
      heading: "You have been added to the team",
      greeting: `Hello ${name},`,
      blocks: [
        { type: "text", text: `${siteConfig.name} created ${what} for you in the back office, where reservations, vouchers and partners are managed.` },
        { type: "rows", rows: [["Sign-in email", to], ["Back office", absoluteUrl("/admin")]] },
        { type: "button", label: "Set my password", href: link },
        { type: "note", text: `This link works once and expires in ${hours} hours. We never send passwords by email.` },
      ],
    },
  };
}

export function passwordResetEmail(to: string, name: string, link: string, hours: number): OutgoingEmail {
  return {
    to,
    subject: `Reset your ${siteConfig.name} password`,
    template: "auth.reset",
    content: {
      preheader: "A password reset was requested for your account.",
      heading: "Reset your password",
      greeting: `Hello ${name},`,
      blocks: [
        { type: "text", text: "Someone — hopefully you — asked to reset the password of your partner account." },
        { type: "button", label: "Choose a new password", href: link },
        { type: "note", text: `The link works once and expires in ${hours} hour${hours > 1 ? "s" : ""}. If you did not ask for this, ignore this email: your password stays unchanged.` },
      ],
    },
  };
}

// ── Partner bookings ───────────────────────────────────────────────────────

export function bookingRequestedAdminEmail(b: BookingForMail & { id: string }, partner: PartnerForMail, available: number): OutgoingEmail {
  return {
    to: siteConfig.contact.email,
    subject: `Reservation request ${b.reference} — ${partner.companyName} · ${b.productName}`,
    template: "booking.requested.admin",
    replyTo: partner.email,
    content: {
      preheader: `${partner.companyName} wants to book ${b.productName} from ${formatDateOnly(b.startDate)}.`,
      heading: "New reservation request",
      blocks: [
        { type: "text", text: `${partner.companyName} (${partner.code}) requested the reservation below. The amount is held on their balance until you decide.` },
        bookingRows(b),
        {
          type: "rows",
          rows: [
            ["Partner", `${partner.companyName} (${partner.code})`],
            ["Contact", `${partner.contactName} · ${partner.phone}`],
            ["Available balance after hold", formatMoney(available, b.currency)],
          ],
        },
        { type: "button", label: "Approve or reject", href: absoluteUrl(`/admin/reservations/${b.reference}`) },
      ],
    },
  };
}

export function bookingRequestedPartnerEmail(to: string, b: BookingForMail): OutgoingEmail {
  return {
    to,
    subject: `Request received — ${b.reference}`,
    template: "booking.requested.partner",
    content: {
      preheader: `We received your request for ${b.productName}.`,
      heading: "We received your reservation request",
      blocks: [
        { type: "text", text: "Our team is checking availability with the provider. The amount is held on your balance and charged only if the reservation is confirmed." },
        bookingRows(b),
        { type: "button", label: "Follow this request", href: absoluteUrl(`/partner/bookings/${b.reference}`) },
      ],
    },
  };
}

export function bookingApprovedEmail(to: string, b: BookingForMail, voucherCode: string, pdf: Buffer): OutgoingEmail {
  return {
    to,
    subject: `Confirmed — ${b.reference} · voucher ${voucherCode}`,
    template: "booking.approved",
    attachments: [{ filename: `voucher-${voucherCode}.pdf`, content: pdf }],
    content: {
      preheader: `Your reservation for ${b.productName} is confirmed.`,
      heading: "Reservation confirmed",
      blocks: [
        { type: "text", text: "The reservation is confirmed and charged to your balance. The voucher is attached and can also be downloaded from your partner space." },
        bookingRows(b),
        { type: "rows", rows: [["Voucher", voucherCode]] },
        { type: "note", text: "The voucher is valid for a single use. It is checked online when presented — copies and edited files are rejected." },
        { type: "button", label: "Open reservation", href: absoluteUrl(`/partner/bookings/${b.reference}`) },
      ],
    },
  };
}

export function bookingRejectedEmail(to: string, b: BookingForMail, reason: string | null): OutgoingEmail {
  const blocks: EmailBlock[] = [
    { type: "text", text: "We could not confirm this reservation. Nothing was charged and the held amount is available again on your balance." },
  ];
  if (reason) blocks.push({ type: "note", text: `Reason: ${reason}` });
  blocks.push(bookingRows(b), { type: "button", label: "Open reservation", href: absoluteUrl(`/partner/bookings/${b.reference}`) });
  return {
    to,
    subject: `Not confirmed — ${b.reference}`,
    template: "booking.rejected",
    content: { preheader: `Your request for ${b.productName} could not be confirmed.`, heading: "Reservation not confirmed", blocks },
  };
}

export function bookingCancelledEmail(to: string, b: BookingForMail, reason: string | null, refundedCents: number): OutgoingEmail {
  const blocks: EmailBlock[] = [
    {
      type: "text",
      text:
        refundedCents > 0
          ? `This reservation was cancelled and ${formatMoney(refundedCents, b.currency)} was credited back to your balance. Its voucher is no longer valid.`
          : "This reservation request was cancelled. Nothing was charged.",
    },
  ];
  if (reason) blocks.push({ type: "note", text: `Reason: ${reason}` });
  blocks.push(bookingRows(b));
  return {
    to,
    subject: `Cancelled — ${b.reference}`,
    template: "booking.cancelled",
    content: { preheader: `${b.reference} was cancelled.`, heading: "Reservation cancelled", blocks },
  };
}

export function ledgerEntryEmail(
  to: string,
  entry: { typeLabel: string; amountCents: number; currency: string; description: string; externalRef: string | null },
  balanceCents: number,
): OutgoingEmail {
  return {
    to,
    subject: `${entry.typeLabel} recorded — ${formatMoney(entry.amountCents, entry.currency)}`,
    template: "ledger.entry",
    content: {
      preheader: `Your balance is now ${formatMoney(balanceCents, entry.currency)}.`,
      heading: `${entry.typeLabel} recorded on your account`,
      blocks: [
        {
          type: "rows",
          rows: [
            ["Type", entry.typeLabel],
            ["Amount", formatMoney(entry.amountCents, entry.currency)],
            ["Description", entry.description],
            ["Reference", entry.externalRef],
            ["New balance", formatMoney(balanceCents, entry.currency)],
          ],
        },
        { type: "text", text: "If anything looks wrong, reply to this email — every movement is traceable on both sides." },
        { type: "button", label: "View statement", href: absoluteUrl("/partner/statement") },
      ],
    },
  };
}

/** Admin → System check: proves the mailbox delivers, end to end. */
export function systemTestEmail(to: string): OutgoingEmail {
  const site = absoluteUrl("/");
  return {
    to,
    subject: `Test email from ${siteConfig.name}`,
    template: "system.test",
    content: {
      preheader: "Email delivery works for this environment.",
      heading: "Email delivery works",
      greeting: "Hello,",
      blocks: [
        { type: "text", text: `This message was sent from ${site} through the configured mailbox. If it reached your inbox (not spam), verification, set-password and voucher emails will reach partners too.` },
        { type: "note", text: "If it landed in spam, check the SPF, DKIM and DMARC records of the sending domain in hPanel → Emails." },
      ],
    },
  };
}

/** Sent to the applicant once they confirm their address: the application is in review. */
export function applicationReceivedEmail(to: string, name: string, company: string): OutgoingEmail {
  return {
    to,
    subject: `We received your application, ${company}`,
    template: "application.received",
    content: {
      preheader: "Your email is confirmed. Our team reviews every application personally.",
      heading: "Your application is in review",
      greeting: `Hello ${name},`,
      blocks: [
        { type: "text", text: `Thank you, your email address is confirmed and the application for ${company} is with our team. We review every application personally, usually within two working days.` },
        { type: "text", text: "If it is approved, you will receive a link to choose your password and open your partner space. You do not need to do anything until then." },
        { type: "note", text: `Questions in the meantime: reply to this email or write to ${siteConfig.contact.email}.` },
      ],
    },
  };
}

const CONTACT_REPLY: Record<string, { subject: string; heading: string; greeting: (n: string) => string; body: string; note: string }> = {
  en: {
    subject: `We received your message — ${siteConfig.name}`,
    heading: "Your message reached the Istanbul desk",
    greeting: (n) => (n ? `Hello ${n},` : "Hello,"),
    body: "Thank you for writing to us. The desk answers every day, usually within the hour. For anything urgent about a trip in progress, WhatsApp is the fastest way to reach us.",
    note: "This is an automatic confirmation. Our reply will come from a person on the team.",
  },
  fr: {
    subject: `Nous avons bien reçu votre message — ${siteConfig.name}`,
    heading: "Votre message est arrivé à l'équipe d'Istanbul",
    greeting: (n) => (n ? `Bonjour ${n},` : "Bonjour,"),
    body: "Merci de nous avoir écrit. L'équipe répond tous les jours, généralement dans l'heure. Pour toute urgence concernant un voyage en cours, WhatsApp est le moyen le plus rapide de nous joindre.",
    note: "Ceci est une confirmation automatique. Notre réponse viendra d'une personne de l'équipe.",
  },
  tr: {
    subject: `Mesajınızı aldık — ${siteConfig.name}`,
    heading: "Mesajınız İstanbul masasına ulaştı",
    greeting: (n) => (n ? `Merhaba ${n},` : "Merhaba,"),
    body: "Bize yazdığınız için teşekkür ederiz. Masa her gün, genellikle bir saat içinde yanıt verir. Devam eden bir seyahatle ilgili acil durumlarda WhatsApp bize en hızlı ulaşma yoludur.",
    note: "Bu otomatik bir onaydır. Yanıtımız ekipten bir kişiden gelecektir.",
  },
  ar: {
    subject: `تلقّينا رسالتك — ${siteConfig.name}`,
    heading: "وصلت رسالتك إلى مكتب إسطنبول",
    greeting: (n) => (n ? `مرحباً ${n}،` : "مرحباً،"),
    body: "شكراً لتواصلك معنا. يرد المكتب كل يوم، عادةً خلال ساعة. لأي أمر عاجل يخص رحلة جارية، واتساب هو أسرع وسيلة للوصول إلينا.",
    note: "هذا تأكيد تلقائي. سيأتيك الرد من أحد أعضاء الفريق.",
  },
};

/** Automatic confirmation to someone who used the public contact form, in their language. */
export function contactAutoReplyEmail(to: string, name: string, locale: string): OutgoingEmail {
  const c = CONTACT_REPLY[locale] ?? CONTACT_REPLY.en;
  return {
    to,
    subject: c.subject,
    template: "contact.autoreply",
    content: {
      lang: CONTACT_REPLY[locale] ? locale : "en",
      preheader: c.heading,
      heading: c.heading,
      greeting: c.greeting(name),
      blocks: [
        { type: "text", text: c.body },
        { type: "button", label: "WhatsApp", href: `https://wa.me/${siteConfig.contact.whatsapp.replace(/\D/g, "")}` },
        { type: "note", text: c.note },
      ],
    },
  };
}

/** Email copy of an in-app notification (see server/notifications). */
export function notificationEmail(to: string, n: { kind: string; title: string; body?: string | null; href?: string | null }): OutgoingEmail {
  return {
    to,
    subject: n.title,
    template: `notify.${n.kind}`,
    content: {
      preheader: n.body ?? n.title,
      heading: n.title,
      blocks: [
        ...(n.body ? [{ type: "text" as const, text: n.body }] : []),
        ...(n.href ? [{ type: "button" as const, label: "Open in Marwen Travel", href: absoluteUrl(n.href) }] : []),
        { type: "note" as const, text: "You receive this because email notifications are on for your account. You can turn them off from the profile menu, in the panel." },
      ],
    },
  };
}

/** A partner's message to the desk. Reply-To is the partner: replying from the mailbox answers them. */
export function partnerMessageEmail(
  to: string,
  m: { from: string; company: string; code: string; email: string; subject: string; message: string; reference: string | null },
): OutgoingEmail {
  return {
    to,
    replyTo: m.email,
    subject: `${m.company} (${m.code}): ${m.subject}`,
    template: "partner.message",
    content: {
      preheader: m.message.slice(0, 120),
      heading: m.subject,
      greeting: `${m.from} from ${m.company} (${m.code}) writes:`,
      blocks: [
        { type: "text", text: m.message },
        ...(m.reference ? [{ type: "button" as const, label: `Open ${m.reference}`, href: absoluteUrl(`/admin/reservations/${m.reference}`) }] : []),
        { type: "note", text: `Reply to this email to answer ${m.from} directly (${m.email}).` },
      ],
    },
  };
}
