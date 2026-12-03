import { NextResponse } from "next/server";
import type { LedgerType } from "@prisma/client";
import { getActor } from "@/server/auth/session";
import { parseDateOnly } from "@/server/availability";
import { getStatement, LEDGER_LABELS, statementCsv } from "@/server/ledger";
import { CURRENCIES } from "@/server/money";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** CSV of the signed-in partner's statement, with the same filters as the page. */
export async function GET(req: Request) {
  const actor = await getActor();
  if (!actor?.partnerId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const sp = new URL(req.url).searchParams;
  const to = parseDateOnly(sp.get("to"));
  const type = (Object.keys(LEDGER_LABELS) as LedgerType[]).find((t) => t === sp.get("type"));
  const rows = await getStatement(actor.partnerId, {
    from: parseDateOnly(sp.get("from")) ?? undefined,
    to: to ? new Date(to.getTime() + 86_399_999) : undefined,
    type,
    currency: CURRENCIES.find((c) => c === sp.get("currency")),
  });

  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(statementCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="marwen-statement-${actor.partnerCode}-${stamp}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
