import { describe, expect, it } from "vitest";
import { canRedeemVoucher, scanLoginPath, scanPath, voucherVerdict } from "@/server/vouchers/scan";

const fmt = (d: Date) => d.toISOString().slice(0, 10);
const issued = { status: "ISSUED" as const, redeemedAt: null, revokedReason: null };

describe("voucher scan redirects", () => {
  it("are same-origin paths, never absolute URLs (no 0.0.0.0 leak from the proxy)", () => {
    expect(scanPath("MV-4K7Q-9XTP", "sig")).toBe("/admin/scan?code=MV-4K7Q-9XTP&s=sig");
    expect(scanLoginPath("MV-4K7Q-9XTP", "sig")).toMatch(/^\/admin\/login\?next=/);
    for (const p of [scanPath("X"), scanLoginPath("X", "s")]) expect(p).not.toMatch(/^[a-z]+:|^\/\//i);
  });

  it("send sign-in back to the scan page with code and signature intact", () => {
    const next = new URLSearchParams(scanLoginPath("MV-AAAA-BBBB", "a+b/c=").split("?")[1]).get("next");
    expect(next).toBe(scanPath("MV-AAAA-BBBB", "a+b/c="));
    // The login page only follows `next` values under /admin.
    expect(next).toMatch(/^\/admin(\/|$|\?)/);
    const q = new URLSearchParams(next!.split("?")[1]);
    expect(q.get("code")).toBe("MV-AAAA-BBBB");
    expect(q.get("s")).toBe("a+b/c=");
  });

  it("omit the signature for typed codes and cap oversized input", () => {
    expect(scanPath("MV-AAAA-BBBB")).toBe("/admin/scan?code=MV-AAAA-BBBB");
    const long = new URLSearchParams(scanPath("X".repeat(100), "s".repeat(200)).split("?")[1]);
    expect(long.get("code")).toHaveLength(20);
    expect(long.get("s")).toHaveLength(64);
  });
});

describe("voucher verdict", () => {
  it("accepts a genuine, unused QR", () => {
    expect(voucherVerdict(issued, true, fmt).tone).toBe("good");
    expect(canRedeemVoucher("ISSUED", true)).toBe(true);
  });

  it("warns on a typed code but still allows redemption", () => {
    expect(voucherVerdict(issued, null, fmt)).toMatchObject({ tone: "warn", title: "Valid — typed code" });
    expect(canRedeemVoucher("ISSUED", null)).toBe(true);
  });

  it("rejects a forged QR before anything else, even on an issued voucher", () => {
    expect(voucherVerdict(issued, false, fmt)).toMatchObject({ tone: "bad", title: "Forged or altered QR code" });
    expect(canRedeemVoucher("ISSUED", false)).toBe(false);
  });

  it("rejects a used voucher and says when it was used", () => {
    const v = voucherVerdict({ status: "REDEEMED", redeemedAt: new Date("2026-12-03T17:27:00Z"), revokedReason: null }, true, fmt);
    expect(v).toMatchObject({ tone: "bad", title: "Already used" });
    expect(v.body).toContain("2026-12-03");
    expect(canRedeemVoucher("REDEEMED", true)).toBe(false);
  });

  it("rejects a revoked voucher with its reason", () => {
    expect(voucherVerdict({ status: "REVOKED", redeemedAt: null, revokedReason: "Cancelled by partner" }, true, fmt)).toMatchObject({ tone: "bad", title: "Revoked", body: "Cancelled by partner" });
    expect(canRedeemVoucher("REVOKED", true)).toBe(false);
  });
});
