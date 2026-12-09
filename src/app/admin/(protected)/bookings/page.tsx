import { prisma } from "@/lib/prisma";
import { siteConfig, whatsappLink } from "@/config/site";
import { formatPrice, cn } from "@/lib/utils";
import {
  buildBookingLeadText,
  getLeadNotificationSetup,
} from "@/lib/lead-notifications";
import {
  resendAllBookings,
  resendBooking,
  setBookingStatus,
  deleteBooking,
} from "./actions";
import { Check, X, RotateCcw, Trash2, MessageCircle, Send } from "lucide-react";

export const dynamic = "force-dynamic";

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-gold/15 text-gold-deep",
  confirmed: "bg-success/15 text-success",
  cancelled: "bg-danger/10 text-danger",
};

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{
    resend?: string;
    sent?: string;
    failed?: string;
  }>;
}) {
  const params = await searchParams;
  const bookings = await prisma.booking.findMany({
    orderBy: { createdAt: "desc" },
  });
  const setup = getLeadNotificationSetup();
  const hasResendResult = Boolean(params.resend);

  return (
    <div className="mx-auto max-w-6xl">
      <h1 className="text-3xl font-semibold">Bookings</h1>
      <p className="mt-1 text-sm text-muted">{bookings.length} total</p>

      <section className="mt-6 rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold">Lead delivery</h2>
            <p className="mt-1 text-sm text-muted">
              New bookings are sent automatically to {siteConfig.contact.phoneDisplay} and {siteConfig.contact.email}.
            </p>
            <p className="mt-2 text-xs text-faint">
              WhatsApp: {setup.whatsapp ? "configured" : "needs API credentials"} · Email: {setup.email ? "configured" : "not configured (see Administration → System check)"}
            </p>
          </div>
          <form action={resendAllBookings}>
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-sm font-medium text-canvas transition-colors hover:bg-gold hover:text-ink"
            >
              <Send className="size-4" />
              Send all historical bookings
            </button>
          </form>
        </div>
        {hasResendResult && (
          <p className="mt-4 rounded-lg bg-canvas px-3 py-2 text-sm text-muted">
            Delivery run finished: {params.sent ?? "0"} sent, {params.failed ?? "0"} failed. A record is counted as sent only when both WhatsApp and email succeed.
          </p>
        )}
      </section>

      <div className="mt-6 space-y-3">
        {bookings.length === 0 && (
          <p className="rounded-xl border border-line bg-surface p-6 text-muted">
            No bookings yet.
          </p>
        )}
        {bookings.map((b) => (
          <div
            key={b.id}
            className="rounded-xl border border-line bg-surface p-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-line px-2 py-0.5 text-xs tracking-wide">
                    {b.reference}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-xs capitalize",
                      STATUS_STYLES[b.status] ?? "bg-ink/5 text-muted",
                    )}
                  >
                    {b.status}
                  </span>
                  <span className="text-xs text-faint">
                    {new Date(b.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="mt-2 font-medium">
                  {b.fromLocation}
                  {b.toLocation ? ` → ${b.toLocation}` : ""}
                </div>
                <div className="mt-1 text-sm text-muted">
                  {b.fullName} · {b.email} · {b.phone}
                </div>
                {b.serviceType === "hotel" ? (
                  <div className="mt-1 text-sm text-muted">
                    {b.roomType ? `${b.roomType} room` : ""}
                    {b.checkIn ? ` · ${new Date(b.checkIn).toLocaleDateString()}` : ""}
                    {b.checkOut ? ` → ${new Date(b.checkOut).toLocaleDateString()}` : ""}
                    {b.nights ? ` · ${b.nights} night(s)` : ""}
                    {b.rooms && b.rooms > 1 ? ` · ${b.rooms} rooms` : ""}
                    {` · ${b.passengers} guest(s)`}
                  </div>
                ) : (
                  <div className="mt-1 text-sm text-muted">
                    {new Date(b.pickupAt).toLocaleString()} · {b.passengers} pax
                    {b.roundTrip ? " · round trip" : ""}
                    {b.flightNumber ? ` · flight ${b.flightNumber}` : ""}
                  </div>
                )}
                {b.notes && (
                  <p className="mt-2 text-sm text-ink/80">“{b.notes}”</p>
                )}
              </div>

              <div className="text-end">
                {b.estimatedPrice != null && (
                  <div className="text-lg font-semibold">
                    {formatPrice(b.estimatedPrice, "en", siteConfig.legacyLeadCurrency)}
                  </div>
                )}
                <div className="mt-3 flex items-center justify-end gap-1">
                  <a
                    href={whatsappLink(
                      buildBookingLeadText({
                        reference: b.reference,
                        serviceType: b.serviceType,
                        fullName: b.fullName,
                        phone: b.phone,
                        email: b.email,
                        fromLocation: b.fromLocation,
                        toLocation: b.toLocation,
                        pickupAt: b.pickupAt,
                        returnAt: b.returnAt,
                        passengers: b.passengers,
                        luggage: b.luggage,
                        flightNumber: b.flightNumber,
                        roundTrip: b.roundTrip,
                        notes: b.notes,
                        estimatedPrice: b.estimatedPrice,
                        locale: b.locale,
                        hotelName: b.hotelName,
                        roomType: b.roomType,
                        checkIn: b.checkIn,
                        checkOut: b.checkOut,
                        nights: b.nights,
                        rooms: b.rooms,
                      }),
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open business WhatsApp"
                    aria-label="Open business WhatsApp"
                    className="inline-flex size-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-success/10 hover:text-success"
                  >
                    <MessageCircle className="size-4" />
                  </a>
                  <form action={resendBooking.bind(null, b.id)}>
                    <IconBtn label="Resend booking notification">
                      <Send className="size-4" />
                    </IconBtn>
                  </form>
                  <form action={setBookingStatus.bind(null, b.id, "confirmed")}>
                    <IconBtn label="Confirm" tone="success">
                      <Check className="size-4" />
                    </IconBtn>
                  </form>
                  <form action={setBookingStatus.bind(null, b.id, "cancelled")}>
                    <IconBtn label="Cancel" tone="danger">
                      <X className="size-4" />
                    </IconBtn>
                  </form>
                  <form action={setBookingStatus.bind(null, b.id, "pending")}>
                    <IconBtn label="Reset to pending">
                      <RotateCcw className="size-4" />
                    </IconBtn>
                  </form>
                  <form action={deleteBooking.bind(null, b.id)}>
                    <IconBtn label="Delete" tone="danger">
                      <Trash2 className="size-4" />
                    </IconBtn>
                  </form>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function IconBtn({
  label,
  tone,
  children,
}: {
  label: string;
  tone?: "success" | "danger";
  children: React.ReactNode;
}) {
  return (
    <button
      type="submit"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex size-8 items-center justify-center rounded-lg text-muted transition-colors",
        tone === "success" && "hover:bg-success/10 hover:text-success",
        tone === "danger" && "hover:bg-danger/10 hover:text-danger",
        !tone && "hover:bg-ink/5 hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}
