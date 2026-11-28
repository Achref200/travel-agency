import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getActor } from "@/server/auth/session";
import { updatePreferences } from "@/server/preferences";

/** Save the signed-in user's own panel theme or language. */
export async function POST(req: Request) {
  const actor = await getActor();
  if (!actor) return NextResponse.json({ ok: false, error: "Sign in again." }, { status: 401 });
  try {
    const saved = await updatePreferences(actor, await req.json());
    return NextResponse.json({ ok: true, ...saved });
  } catch (error) {
    if (error instanceof ZodError || error instanceof SyntaxError) {
      return NextResponse.json({ ok: false, error: "Choose a theme or a language." }, { status: 400 });
    }
    throw error;
  }
}
