import "server-only";

import { siteConfig } from "@/config/site";
import { activeTransport, transmit } from "@/server/email/transport";
import type { VoucherData } from "@/lib/voucher";

export type ContactLead = {
  name: string;
  email: string;
  subject?: string | null;
  message: string;
};

export type NotificationChannelResult = {
  status: "sent" | "skipped" | "failed";
  error?: string;
};

/** Email is the only channel: the business inbox gets a copy of every lead. */
export type LeadNotificationResult = {
  email: NotificationChannelResult;
  ok: boolean;
};

function textRow(label: string, value?: string | number | null): string | null {
  return value === undefined || value === null || value === ""
    ? null
    : `${label}: ${value}`;
}

function dateTime(value?: string | Date | null): string | null {
  if (!value) return null;
  const date = typeof value === "string" ? new Date(value) : value;
  return Number.isNaN(date.getTime())
    ? null
    : new Intl.DateTimeFormat("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

/** Text for a new booking notification sent to the business inbox. */
export function buildBookingLeadText(data: VoucherData): string {
  const lines = [
    "NEW BOOKING REQUEST",
    textRow("Reference", data.reference),
    textRow("Service", data.serviceType),
    textRow("Customer", data.fullName),
    textRow("Email", data.email),
    textRow("From", data.fromLocation),
    textRow("To", data.toLocation),
    textRow("Pickup", dateTime(data.pickupAt)),
    data.roundTrip ? textRow("Return", dateTime(data.returnAt)) : null,
    textRow("Passengers", data.passengers),
    textRow("Luggage", data.luggage),
    textRow("Flight", data.flightNumber),
    textRow("Hotel", data.hotelName),
    textRow("Room", data.roomType),
    textRow("Check-in", dateTime(data.checkIn)),
    textRow("Check-out", dateTime(data.checkOut)),
    textRow("Nights", data.nights),
    textRow("Rooms", data.rooms),
    textRow(
      "Estimated total",
      data.estimatedPrice != null
        ? `${data.estimatedPrice} ${siteConfig.legacyLeadCurrency}`
        : null,
    ),
    textRow("Notes", data.notes),
  ];

  return lines.filter((line): line is string => Boolean(line)).join("\n");
}

/** Text for a new contact-form notification sent to the business inbox. */
export function buildContactLeadText(data: ContactLead): string {
  const lines = [
    "NEW CONTACT MESSAGE",
    textRow("Name", data.name),
    textRow("Email", data.email),
    textRow("Subject", data.subject),
    "Message:",
    data.message,
  ];

  return lines.filter((line): line is string => Boolean(line)).join("\n");
}

/** Whether the server can send the inbox copy. */
export function getLeadNotificationSetup() {
  return { email: activeTransport() !== "none" };
}

function skipped(message: string): NotificationChannelResult {
  return { status: "skipped", error: message };
}

function failed(error: unknown): NotificationChannelResult {
  return {
    status: "failed",
    error: error instanceof Error ? error.message : "Unknown delivery error",
  };
}

async function sendEmailText(
  subject: string,
  text: string,
): Promise<NotificationChannelResult> {
  if (activeTransport() === "none") {
    return skipped("Email is not configured. Set SMTP_HOST, SMTP_USER and SMTP_PASSWORD.");
  }
  const sent = await transmit({ to: siteConfig.contact.email, subject, text });
  return sent.ok ? { status: "sent" } : failed(new Error(sent.error));
}

async function deliver(
  text: string,
  subject: string,
): Promise<LeadNotificationResult> {
  const email = await sendEmailText(subject, text);
  return { email, ok: email.status === "sent" };
}

/** Deliver a booking lead to the business inbox. */
export function notifyBookingLead(data: VoucherData) {
  return deliver(
    buildBookingLeadText(data),
    `New booking ${data.reference} — ${data.fullName}`,
  );
}

/** Deliver a contact message to the business inbox. */
export function notifyContactLead(data: ContactLead) {
  return deliver(
    buildContactLeadText(data),
    `New contact message — ${data.name}`,
  );
}
