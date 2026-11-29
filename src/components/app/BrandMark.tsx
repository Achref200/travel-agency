import { Plane } from "lucide-react";
import { cn } from "@/lib/utils";

// The logo's ring is broken left and right, where MARWEN and TRAVEL sit.
// Arcs of radius 36 around (50,50), open ±22° at 0° and 180°.
const RING_TOP = "M16.62 36.51A36 36 0 0 1 83.38 36.51";
const RING_BOTTOM = "M83.38 63.49A36 36 0 0 1 16.62 63.49";

/**
 * The Marwen Travel mark (ring and plane), drawn from the logo so it stays
 * sharp at any size and takes the text colour. For the app bars and sidebars.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeLinecap="round" className={className} aria-hidden>
      <path d={RING_TOP} strokeWidth={7} />
      <path d={RING_BOTTOM} strokeWidth={7} />
      {/* Large plane: the mark is mostly seen at 24–36px. */}
      <Plane x={22} y={22} width={56} height={56} strokeWidth={2.3} />
    </svg>
  );
}

/** The mark in its navy disc, as on the logo file. */
export function BrandDisc({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-sea text-white ring-1 ring-white/15", className)}>
      <BrandMark className="size-[78%]" />
    </span>
  );
}

/**
 * The full logo — MARWEN [ring + plane] TRAVEL — for the sign-in screens,
 * with one quiet motion: a gold point travelling the ring, like a flight on
 * a tracker. Still when the person prefers reduced motion.
 */
export function BrandLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 100" fill="none" className={className} role="img" aria-label="Marwen Travel">
      <g stroke="currentColor" strokeLinecap="round">
        <path d={RING_TOP} transform="translate(60 0)" strokeWidth={2.4} />
        <path d={RING_BOTTOM} transform="translate(60 0)" strokeWidth={2.4} />
        {/* Flight paths: faint outer rings. */}
        <circle cx={110} cy={50} r={46} strokeOpacity={0.12} strokeWidth={0.6} />
        <circle cx={110} cy={50} r={49} strokeOpacity={0.06} strokeWidth={0.6} strokeDasharray="1.5 3" />
      </g>
      <Plane x={96} y={36} width={28} height={28} strokeWidth={1.6} color="currentColor" />
      <g fill="currentColor" fontSize={11.5} letterSpacing={0.6}>
        <text x={72} y={54} textAnchor="end">
          MARWEN
        </text>
        <text x={148} y={54}>
          TRAVEL
        </text>
      </g>
      <g className="logo-orbit">
        <circle cx={110} cy={14} r={2.2} className="fill-gold" />
        <circle cx={110} cy={14} r={5} className="fill-gold" fillOpacity={0.18} />
      </g>
    </svg>
  );
}
