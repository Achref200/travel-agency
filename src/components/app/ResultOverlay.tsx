"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { haptic } from "@/lib/haptics";

export type ResultTone = "success" | "warning" | "error";

/**
 * iPhone-style result card, the way iOS confirms a purchase or refuses a
 * Face ID: a centred, blurred card with one animated mark.
 *  - success: the circle draws, then the check, with a small spring; closes by itself
 *  - error:   an × and the side-to-side shake of a wrong passcode; stays until acknowledged
 *  - warning: amber "!", stays until acknowledged
 * Plays the matching haptic where the device supports it (lib/haptics).
 * Static marks with reduced motion.
 */
export function ResultOverlay({
  open,
  tone,
  title,
  body,
  onClose,
  closeLabel = "OK",
  autoCloseMs = 2200,
}: {
  open: boolean;
  tone: ResultTone;
  title: string;
  body?: ReactNode;
  onClose: () => void;
  closeLabel?: string;
  /** Success only; errors and warnings wait for the person. */
  autoCloseMs?: number;
}) {
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    haptic(tone);
    button.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const timer = tone === "success" ? setTimeout(onClose, autoCloseMs) : undefined;
    return () => {
      window.removeEventListener("keydown", onKey);
      if (timer) clearTimeout(timer);
    };
  }, [open, tone, autoCloseMs, onClose]);

  if (!open) return null;
  const color = tone === "success" ? "text-success" : tone === "error" ? "text-danger" : "text-gold-deep";

  return (
    <div className="result-backdrop fixed inset-0 z-[70] flex items-center justify-center bg-black/25 p-6 backdrop-blur-[2px]" onClick={onClose}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="result-title"
        onClick={(e) => e.stopPropagation()}
        className={cn("result-card w-full max-w-[18rem] rounded-[1.75rem] bg-surface/95 px-6 pb-5 pt-7 text-center shadow-[0_30px_80px_-20px_rgb(0_0_0/0.45)] backdrop-blur-xl", tone === "error" && "result-shake")}
      >
        <svg viewBox="0 0 64 64" className={cn("mx-auto size-[4.5rem]", color)} aria-hidden>
          <circle className="result-ring" pathLength={1} cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="4" />
          {tone === "success" && <path className="result-mark" pathLength={1} d="M19 33.5l9 9 17-19" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />}
          {tone === "error" && <path className="result-mark" pathLength={1} d="M23 23l18 18M41 23L23 41" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />}
          {tone === "warning" && <path className="result-mark" pathLength={1} d="M32 19v16M32 44.5v.5" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />}
        </svg>
        <p id="result-title" className="mt-4 text-lg font-semibold leading-snug text-ink">
          {title}
        </p>
        {body && <div className="mt-1.5 text-sm leading-relaxed text-body">{body}</div>}
        <button
          ref={button}
          type="button"
          onClick={onClose}
          className="mt-5 h-11 w-full rounded-full bg-strong text-base font-semibold text-ink transition-colors active:bg-line-soft"
        >
          {closeLabel}
        </button>
      </div>
    </div>
  );
}
