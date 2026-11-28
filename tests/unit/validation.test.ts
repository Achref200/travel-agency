import { describe, expect, it } from "vitest";
import { contactSchema } from "@/lib/validation";

const valid = { name: "Amel Ben Ali", email: "amel@agency.example", message: "We would like to discuss group rates." };

describe("contactSchema", () => {
  it("accepts a normal message", () => {
    expect(contactSchema.safeParse(valid).success).toBe(true);
  });
  it("rejects a message that is too short", () => {
    expect(contactSchema.safeParse({ ...valid, message: "hi" }).success).toBe(false);
  });
  it("rejects an invalid email", () => {
    expect(contactSchema.safeParse({ ...valid, email: "not-an-email" }).success).toBe(false);
  });
  it("rejects a filled honeypot", () => {
    expect(contactSchema.safeParse({ ...valid, company: "bot" }).success).toBe(false);
  });
});
