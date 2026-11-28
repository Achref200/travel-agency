import { useTranslations } from "next-intl";
import { CircleCheck, Lock } from "lucide-react";
import { PartnershipStory } from "./PartnershipStory";

/**
 * "How the partnership works": a navy sheet that rises over the page (the
 * page reads as layers), holding the scroll story. Each step is illustrated
 * with what the partner really sees in their space, drawn in HTML — the
 * names and amounts are illustrative.
 */
export function HowItWorks() {
  const t = useTranslations("Home.how");
  const m = (key: string) => t(`mock.${key}`);

  const frame = "mx-auto w-full max-w-md rounded-2xl bg-canvas p-6 text-ink shadow-[0_40px_80px_-30px_rgb(0_0_0/0.6)] ring-1 ring-white/10";
  const row = "flex items-center justify-between gap-4 border-b border-line-soft py-3 text-sm last:border-0";

  const apply = (
    <div className={frame}>
      <p className="text-sm font-semibold text-muted">{m("applyTitle")}</p>
      <div className="mt-4 space-y-3">
        <div className="rounded-sm border border-line px-3.5 py-2.5">
          <span className="block text-xs text-muted">{m("applyAgency")}</span>
          <span className="block font-medium">Yasmine Travel</span>
        </div>
        <div className="rounded-sm border border-line px-3.5 py-2.5">
          <span className="block text-xs text-muted">{m("applyCity")}</span>
          <span className="block font-medium">Tunis</span>
        </div>
      </div>
      <p className="mt-5 flex items-center gap-2 rounded-sm bg-gold-soft px-3.5 py-2.5 text-sm font-medium text-gold-deep">
        <CircleCheck className="size-4" aria-hidden /> {m("applyStatus")}
      </p>
    </div>
  );

  const fund = (
    <div className={frame}>
      <p className="text-sm font-semibold text-muted">{m("fundTitle")}</p>
      <div className="mt-3">
        {/* No amounts: the public site never shows prices (AGENTS.md rule 10). */}
        <div className={row}>
          <span>{m("fundDeposit")}</span>
          <span className="rounded-full bg-success/10 px-2.5 py-0.5 text-xs font-semibold text-success">{m("fundReceived")}</span>
        </div>
        <div className={row}>
          <span>{m("fundHotel")}</span>
          <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-xs font-semibold text-gold-deep">{m("fundHeld")}</span>
        </div>
      </div>
      <div className="mt-4 rounded-md bg-brand px-4 py-4 text-white">
        <span className="block text-xs text-white/60">{m("fundBalance")}</span>
        <span aria-hidden className="mt-3 block h-2 overflow-hidden rounded-full bg-white/15">
          <span className="block h-full w-[72%] rounded-full bg-gold" />
        </span>
        <span className="mt-2 block text-sm text-white/80">{m("fundLive")}</span>
      </div>
    </div>
  );

  const book = (
    <div className={`${frame} overflow-hidden p-0`}>
      <div className="flex items-center justify-between bg-brand px-6 py-4 text-white">
        <span className="text-base font-bold" dir="ltr">
          Marwen Travel<span className="text-gold">.</span>
        </span>
        <span className="text-xs font-semibold text-gold">{m("bookTitle")}</span>
      </div>
      <div className="flex items-start justify-between gap-5 p-6">
        <div className="min-w-0">
          <span className="block text-lg font-bold tracking-wide text-brand sm:text-xl" dir="ltr">
            MV-7KQ2-H4XD
          </span>
          <span className="mt-3 block text-xs text-muted">{m("bookGuest")}</span>
          <span className="block font-medium">Leila Ben Salah</span>
          <span className="mt-4 flex items-center gap-1.5 text-xs font-medium text-muted">
            <Lock className="size-3.5" aria-hidden /> {m("bookStatus")}
          </span>
        </div>
        <QrMark />
      </div>
    </div>
  );

  return (
    <section className="px-2 py-2 sm:px-3">
      <div className="rounded-[2rem] bg-brand text-white">
        <div className="shell py-20 md:py-28">
          <PartnershipStory
            title={t("title")}
            lead={t("lead")}
            steps={[
              { title: t("steps.apply.title"), body: t("steps.apply.body"), visual: apply },
              { title: t("steps.fund.title"), body: t("steps.fund.body"), visual: fund },
              { title: t("steps.book.title"), body: t("steps.book.body"), visual: book },
            ]}
          />
        </div>
      </div>
    </section>
  );
}

/** A QR-like mark, drawn deterministically (it encodes nothing). */
function QrMark() {
  const n = 21;
  const cells: [number, number][] = [];
  const finder = (x: number, y: number) => {
    const inBox = (ox: number, oy: number) => x >= ox && x < ox + 7 && y >= oy && y < oy + 7;
    for (const [ox, oy] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
      if (inBox(ox, oy)) {
        const dx = x - ox;
        const dy = y - oy;
        return dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4);
      }
    }
    return null;
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const f = finder(x, y);
      if (f === null ? (x * 7 + y * 13 + x * y) % 5 < 2 : f) cells.push([x, y]);
    }
  }
  return (
    <svg viewBox={`0 0 ${n} ${n}`} className="size-20 shrink-0 text-brand sm:size-24" aria-hidden shapeRendering="crispEdges">
      {cells.map(([x, y]) => (
        <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill="currentColor" />
      ))}
    </svg>
  );
}
