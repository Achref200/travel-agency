import { NextResponse } from "next/server";
import { getBackOffice } from "@/server/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Target of the QR printed on vouchers. It reveals nothing by itself: it
 * forwards to the staff-only verification page. Staff who are not signed in
 * go through the admin sign-in first and come back to this voucher.
 */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const signature = new URL(req.url).searchParams.get("s") ?? "";
  const verify = new URL("/admin/vouchers/verify", req.url);
  verify.searchParams.set("code", code.slice(0, 20));
  if (signature) verify.searchParams.set("s", signature.slice(0, 64));

  if (await getBackOffice()) return NextResponse.redirect(verify, 307);

  const login = new URL("/admin/login", req.url);
  login.searchParams.set("next", `${verify.pathname}${verify.search}`);
  return NextResponse.redirect(login, 307);
}
