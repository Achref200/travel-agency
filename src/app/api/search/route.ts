import { NextResponse } from "next/server";
import { getActor } from "@/server/auth/session";
import { globalSearch } from "@/server/search";
import { rateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** ⌘K search for the signed-in user; results are scoped to their role. */
export async function GET(req: Request) {
  const actor = await getActor();
  if (!actor) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!rateLimit(`search:${actor.userId}`, 120, 60_000).ok) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  const q = new URL(req.url).searchParams.get("q") ?? "";
  return NextResponse.json({ hits: await globalSearch(actor, q) }, { headers: { "Cache-Control": "private, no-store" } });
}
