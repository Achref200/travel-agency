import { NextResponse } from "next/server";
import { endSession } from "@/server/auth/session";

export const runtime = "nodejs";

/** Revokes the session server-side; clearing the cookie alone would leave a copied token valid. */
export async function POST() {
  await endSession();
  return NextResponse.json({ ok: true });
}
