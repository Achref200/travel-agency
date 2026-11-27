import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyLogin } from "@/server/auth/accounts";
import { startSession } from "@/server/auth/session";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().trim().email().max(160),
  password: z.string().min(1).max(200),
});

export async function POST(req: Request) {
  const ip = clientIp(req);
  // Per IP and per targeted account, so one attacker cannot spray many
  // accounts and many IPs cannot hammer one account.
  const byIp = rateLimit(`admin-login:ip:${ip}`, 10, 5 * 60_000);
  if (!byIp.ok) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429, headers: { "Retry-After": String(byIp.retryAfter) } });
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });

  const byAccount = rateLimit(`admin-login:acct:${parsed.data.email.toLowerCase()}`, 8, 15 * 60_000);
  if (!byAccount.ok) {
    return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429, headers: { "Retry-After": String(byAccount.retryAfter) } });
  }

  const result = await verifyLogin(parsed.data.email, parsed.data.password, ["ADMIN", "STAFF"], ip);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: "invalid_credentials" }, { status: 401 });
  }
  await startSession(result.user);
  return NextResponse.json({ ok: true });
}
