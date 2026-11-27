import { describe, expect, it } from "vitest";
import {
  createSessionToken,
  hashPassword,
  verifyPassword,
  verifySessionToken,
  type Session,
} from "@/lib/auth";

const session = (overrides: Partial<Session> = {}): Session => ({
  sub: "user_1",
  email: "admin@example.com",
  exp: Date.now() + 60_000,
  ...overrides,
});

describe("password hashing", () => {
  it("verifies the original password", () => {
    const stored = hashPassword("correct horse battery staple");
    expect(verifyPassword("correct horse battery staple", stored)).toBe(true);
  });

  it("rejects a wrong password", () => {
    expect(verifyPassword("wrong", hashPassword("right"))).toBe(false);
  });

  it("salts every hash", () => {
    expect(hashPassword("same")).not.toBe(hashPassword("same"));
  });

  it.each(["", "nocolon", ":", "salt:", ":hash"])("rejects malformed stored value %j", (stored) => {
    expect(verifyPassword("anything", stored)).toBe(false);
  });
});

describe("session tokens", () => {
  it("round-trips a valid session", () => {
    const s = session();
    expect(verifySessionToken(createSessionToken(s))).toEqual(s);
  });

  it("rejects an expired session", () => {
    expect(verifySessionToken(createSessionToken(session({ exp: Date.now() - 1 })))).toBeNull();
  });

  it("rejects a payload altered to escalate identity", () => {
    const [, sig] = createSessionToken(session()).split(".");
    const forged = Buffer.from(JSON.stringify(session({ sub: "someone_else" }))).toString("base64url");
    expect(verifySessionToken(`${forged}.${sig}`)).toBeNull();
  });

  it("rejects a tampered signature", () => {
    const token = createSessionToken(session());
    const flipped = token.slice(0, -1) + (token.endsWith("A") ? "B" : "A");
    expect(verifySessionToken(flipped)).toBeNull();
  });

  it.each(["", "abc", "a.b.c", ".", "x."])("rejects garbage token %j", (token) => {
    expect(verifySessionToken(token)).toBeNull();
  });
});
