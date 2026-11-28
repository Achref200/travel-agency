import { NextResponse } from "next/server";
import { endSession } from "@/server/auth/session";

export const runtime = "nodejs";

/** Sign out from any surface: revokes the session server-side and clears the cookie. */
export async function POST() {
  await endSession();
  return NextResponse.json({ ok: true });
}
