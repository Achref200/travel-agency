import { NextResponse } from "next/server";
import { getActor } from "@/server/auth/session";
import { markAllRead } from "@/server/notifications";

export const runtime = "nodejs";

export async function POST() {
  const actor = await getActor();
  if (!actor) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  await markAllRead(actor.userId);
  return NextResponse.json({ ok: true });
}
