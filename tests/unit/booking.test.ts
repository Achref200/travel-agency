import { describe, expect, it } from "vitest";
import { estimatePrice, generateReference } from "@/lib/booking";
import { bookingSchema, contactSchema } from "@/lib/validation";

describe("estimatePrice", () => {
  it.each([
    [{ serviceType: "transfer", passengers: 2, roundTrip: false }, 35],
    [{ serviceType: "transfer", passengers: 5, roundTrip: false }, 55],
    [{ serviceType: "transfer", passengers: 2, roundTrip: true }, 63],
    [{ serviceType: "hourly", hours: 3, passengers: 2, roundTrip: false }, 90],
    [{ serviceType: "hourly", passengers: 2, roundTrip: false }, 120],
    [{ serviceType: "tour", passengers: 6, roundTrip: false }, 140],
  ] as const)("%o -> %d", (input, expected) => {
    expect(estimatePrice(input)).toBe(expected);
  });
});

describe("generateReference", () => {
  it("uses the brand prefix and an unambiguous alphabet", () => {
    for (let i = 0; i < 200; i++) {
      expect(generateReference()).toMatch(/^MA-[A-HJ-NP-Z2-9]{6}$/);
    }
  });
});

const validBooking = {
  serviceType: "transfer",
  fromLocation: "Istanbul Airport",
  pickupAt: "2026-12-10T10:00",
  fullName: "Jane Doe",
  email: "jane@example.com",
  phone: "+905551112233",
};

describe("bookingSchema", () => {
  it("accepts a minimal transfer booking and applies defaults", () => {
    const parsed = bookingSchema.parse(validBooking);
    expect(parsed).toMatchObject({ passengers: 1, luggage: 0, roundTrip: false });
  });

  it("rejects a filled honeypot", () => {
    expect(bookingSchema.safeParse({ ...validBooking, company: "bot" }).success).toBe(false);
  });

  it.each([
    ["email", "not-an-email"],
    ["passengers", 0],
    ["passengers", 21],
    ["roomType", "suite"],
    ["serviceType", "flight"],
  ])("rejects invalid %s=%j", (field, value) => {
    expect(bookingSchema.safeParse({ ...validBooking, [field]: value }).success).toBe(false);
  });
});

describe("contactSchema", () => {
  it("rejects a message that is too short", () => {
    expect(contactSchema.safeParse({ name: "Al", email: "a@b.co", message: "hi" }).success).toBe(false);
  });
});
