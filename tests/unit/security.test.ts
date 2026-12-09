import { describe, expect, it } from "vitest";
import { hashPassword, passwordProblem, verifyPassword } from "@/server/auth/password";
import { assertCan, can, ForbiddenError, ROLE_PERMISSIONS, type Actor } from "@/server/auth/permissions";
import { bookingReference, partnerCode, randomToken, sha256, voucherCode } from "@/server/codes";
import { isGenuineSignature, voucherSignature, voucherUrl } from "@/server/vouchers/signature";
import { esc, renderEmail } from "@/server/email/layout";

describe("passwords", () => {
  it("round-trips and rejects wrong passwords", () => {
    const stored = hashPassword("correct horse 42 battery");
    expect(verifyPassword("correct horse 42 battery", stored)).toBe(true);
    expect(verifyPassword("correct horse 42 batterY", stored)).toBe(false);
  });

  it("verifies hashes in the legacy AdminUser format (migrated admins keep their password)", () => {
    // salt:hash hex, scrypt keylen 64 — exactly what the old lib/auth.ts wrote.
    const legacy = hashPassword("OldAdmin!pass1");
    expect(legacy).toMatch(/^[0-9a-f]{32}:[0-9a-f]{128}$/);
    expect(verifyPassword("OldAdmin!pass1", legacy)).toBe(true);
  });

  it.each([null, undefined, "", "nocolon", "salt:", ":abc", "salt:not-hex!"])("rejects malformed stored value %j", (stored) => {
    expect(verifyPassword("anything", stored)).toBe(false);
  });

  it.each([
    ["short1", "at least"],
    ["onlyletterslong", "letters and numbers"],
    ["123456789012", "letters and numbers"],
    ["achref2026secure", "email"],
  ])("policy refuses %j", (password, hint) => {
    expect(passwordProblem(password, "achref@example.com")).toContain(hint);
  });

  it("accepts a reasonable passphrase", () => {
    expect(passwordProblem("Bosphorus sunset 2027", "achref@example.com")).toBeNull();
  });
});

describe("permissions", () => {
  const actor = (role: Actor["role"]): Actor => ({
    userId: "u", sessionId: "s", role, email: "x@y.z", name: "X", partnerId: role === "PARTNER" ? "p" : null, partnerCode: null, companyName: null, theme: "LIGHT", locale: "en",
  });

  it("partners can book but never decide, write the ledger or redeem", () => {
    const p = actor("PARTNER");
    expect(can(p, "bookings.create")).toBe(true);
    for (const perm of ["bookings.decide", "ledger.write", "vouchers.redeem", "partners.read", "settings.manage"] as const) {
      expect(can(p, perm)).toBe(false);
    }
  });

  it("admins cannot create partner bookings on someone's behalf", () => {
    expect(can(actor("ADMIN"), "bookings.create")).toBe(false);
    expect(can(actor("ADMIN"), "vouchers.redeem")).toBe(true);
  });

  it("only admins approve partner sign-ins", () => {
    expect(can(actor("ADMIN"), "partners.approveLogin")).toBe(true);
    expect(can(actor("STAFF"), "partners.approveLogin")).toBe(false);
    expect(can(actor("PARTNER"), "partners.approveLogin")).toBe(false);
  });

  it("anonymous has nothing", () => {
    expect(can(null, "catalog.read")).toBe(false);
    expect(() => assertCan(null, "catalog.read")).toThrow(ForbiddenError);
  });

  it("every role is defined", () => {
    expect(Object.keys(ROLE_PERMISSIONS).sort()).toEqual(["ADMIN", "PARTNER", "STAFF"]);
  });

  it("staff run the desk but never move money, admit partners, change rules or manage accounts", () => {
    const s = actor("STAFF");
    for (const perm of ["bookings.decide", "vouchers.redeem", "partners.read", "content.manage"] as const) expect(can(s, perm)).toBe(true);
    for (const perm of ["ledger.write", "partners.manage", "settings.manage", "audit.read", "team.manage", "bookings.create"] as const) {
      expect(can(s, perm)).toBe(false);
    }
  });

  it("admins can do everything staff can", () => {
    for (const perm of ROLE_PERMISSIONS.STAFF) expect(can(actor("ADMIN"), perm)).toBe(true);
  });
});

describe("codes and tokens", () => {
  it("generates codes without ambiguous characters", () => {
    for (let i = 0; i < 300; i++) {
      expect(bookingReference()).toMatch(/^MB-[A-HJKMNP-Z2-9]{6}$/);
      expect(voucherCode()).toMatch(/^MV-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/);
      expect(partnerCode()).toMatch(/^P-[A-HJKMNP-Z2-9]{5}$/);
    }
  });

  it("tokens are 256-bit, unique, and stored only as a hash", () => {
    const a = randomToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(randomToken()).not.toBe(a);
    expect(sha256(a)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("voucher signatures", () => {
  it("accepts the genuine signature only", () => {
    const sig = voucherSignature("v1", "nonce-a");
    expect(isGenuineSignature("v1", "nonce-a", sig)).toBe(true);
    expect(isGenuineSignature("v2", "nonce-a", sig)).toBe(false); // copied onto another voucher
    expect(isGenuineSignature("v1", "nonce-b", sig)).toBe(false); // nonce rotated on revocation
    expect(isGenuineSignature("v1", "nonce-a", sig.slice(0, -1) + "x")).toBe(false);
    expect(isGenuineSignature("v1", "nonce-a", "")).toBe(false);
    expect(isGenuineSignature("v1", "nonce-a", null)).toBe(false);
  });

  it("builds a verification URL with the code and signature", () => {
    const url = new URL(voucherUrl("MV-AAAA-BBBB", "v1", "n"));
    expect(url.pathname).toBe("/v/MV-AAAA-BBBB");
    expect(url.searchParams.get("s")).toBe(voucherSignature("v1", "n"));
  });
});

describe("email rendering", () => {
  it("escapes partner-typed text", () => {
    expect(esc(`<img src=x onerror="alert(1)">`)).toBe("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    const { html } = renderEmail({
      preheader: "p",
      heading: "<b>H</b>",
      blocks: [{ type: "rows", rows: [["Guest", "<script>x</script>"]] }],
    });
    expect(html).not.toContain("<script>x</script>");
    expect(html).not.toContain("<b>H</b>");
  });

  it("drops empty rows and produces a plain-text part", () => {
    const { text } = renderEmail({
      preheader: "p",
      heading: "Heading",
      blocks: [{ type: "rows", rows: [["A", "1"], ["B", null], ["C", ""]] }, { type: "button", label: "Go", href: "https://x.test/a" }],
    });
    expect(text).toContain("A: 1");
    expect(text).not.toContain("B:");
    expect(text).toContain("Go: https://x.test/a");
  });
});
