/**
 * Tactile feedback for an outcome, where the device allows it.
 *
 * - Android browsers: the Vibration API (a short tap for success, a triple
 *   buzz for failure — the rhythm people know from a refused payment).
 * - iPhone Safari has no Vibration API. Since iOS 18 a native "switch"
 *   checkbox plays the system haptic when toggled; toggling a hidden one is
 *   the only way a web page can produce it. Best effort: iOS may ignore it
 *   when the call is not close enough to a tap.
 * - Elsewhere: nothing (the visual feedback carries the message).
 */
export type Haptic = "success" | "warning" | "error";

const PATTERNS: Record<Haptic, number[]> = {
  success: [18],
  warning: [14, 70, 14],
  error: [30, 60, 30, 60, 30],
};

let iosSwitch: HTMLLabelElement | null = null;

function iosTap() {
  if (!iosSwitch) {
    const label = document.createElement("label");
    label.setAttribute("aria-hidden", "true");
    label.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
    iosSwitch = label;
  }
  iosSwitch.click();
}

export function haptic(kind: Haptic) {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  if (typeof navigator.vibrate === "function" && navigator.vibrate(PATTERNS[kind])) return;
  if (/iPhone|iPad|iPod/.test(navigator.userAgent)) {
    const pulses = kind === "success" ? 1 : kind === "warning" ? 2 : 3;
    for (let i = 0; i < pulses; i++) setTimeout(iosTap, i * 110);
  }
}
