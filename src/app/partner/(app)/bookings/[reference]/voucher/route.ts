import { NextResponse } from "next/server";
import { getActor } from "@/server/auth/session";
import { DomainError } from "@/server/db";
import { voucherPdfForBooking } from "@/server/vouchers/vouchers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The voucher PDF, rendered on demand for its owner (or an admin). */
export async function GET(_req: Request, { params }: { params: Promise<{ reference: string }> }) {
  const actor = await getActor();
  if (!actor) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { reference } = await params;
  try {
    const { pdf, filename } = await voucherPdfForBooking(actor, reference);
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof DomainError) return NextResponse.json({ error: error.message }, { status: error.code === "not_found" ? 404 : 409 });
    throw error;
  }
}
