import { getBackOffice } from "@/server/auth/session";
import { scanLoginPath, scanPath } from "@/server/vouchers/scan";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Target of the QR printed on vouchers. It reveals nothing by itself: it
 * forwards to the standalone, staff-only scan page. Staff who are not signed
 * in go through the admin sign-in first and come back to this voucher.
 *
 * The Location header is a relative path on purpose. Behind Hostinger's proxy
 * `req.url` holds the internal bind address (0.0.0.0:PORT), and a redirect
 * built from it sends the phone to a host it cannot reach. Browsers resolve a
 * relative Location against the address they actually requested.
 */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const signature = new URL(req.url).searchParams.get("s");
  const target = (await getBackOffice()) ? scanPath(code, signature) : scanLoginPath(code, signature);
  return new Response(null, {
    status: 307,
    headers: { Location: target, "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}
