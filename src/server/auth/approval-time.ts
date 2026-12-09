/**
 * Pure rules for partner sign-in approval (no database, unit-tested).
 *
 * A partner sign-in creates a pending session. It counts only once Marwen
 * (an admin) approves it, and an approved session ends at the daily cutoff
 * (18:00 Tunisia time by default). A request nobody answers expires.
 */

/** How long a sign-in request waits for an answer. */
export const PENDING_TTL_MS = 15 * 60_000;
/** Approved after the cutoff (an emergency): the session lasts this long. */
export const LATE_APPROVAL_MS = 60 * 60_000;
export const DEFAULT_CUTOFF_HOUR = 18;
/** Tunisia: Marwen's partners work on Tunis time (UTC+1, no daylight saving). */
export const APPROVAL_TIME_ZONE = "Africa/Tunis";

/** Minutes the zone is ahead of UTC at `at` (e.g. 60 for Tunis). */
function zoneOffsetMinutes(at: Date, timeZone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return Math.round((asUtc - at.getTime()) / 60_000);
}

/** The cutoff instant (e.g. 18:00 local) on the local calendar day of `now`. */
export function cutoffToday(now: Date, cutoffHour = DEFAULT_CUTOFF_HOUR, timeZone = APPROVAL_TIME_ZONE): Date {
  const offset = zoneOffsetMinutes(now, timeZone);
  const local = new Date(now.getTime() + offset * 60_000);
  const localCutoff = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), cutoffHour, 0, 0);
  return new Date(localCutoff - offset * 60_000);
}

/**
 * When a session approved at `now` must end: today's cutoff, or — if Marwen
 * approves after the cutoff — one hour, so a late emergency still works.
 */
export function approvedSessionEnd(now: Date, cutoffHour = DEFAULT_CUTOFF_HOUR, timeZone = APPROVAL_TIME_ZONE): Date {
  const cutoff = cutoffToday(now, cutoffHour, timeZone);
  return cutoff > now ? cutoff : new Date(now.getTime() + LATE_APPROVAL_MS);
}

export type SessionState = "active" | "pending" | "denied" | "expired" | "revoked";

type SessionFields = { approvedAt: Date | null; deniedAt: Date | null; revokedAt: Date | null; expiresAt: Date };

/**
 * Where a session stands. Back-office sessions never wait for approval;
 * a partner session is usable only once approved.
 */
export function sessionState(s: SessionFields, needsApproval: boolean, now: Date): SessionState {
  if (s.deniedAt) return "denied";
  if (s.revokedAt) return "revoked";
  if (s.expiresAt <= now) return "expired";
  if (needsApproval && !s.approvedAt) return "pending";
  return "active";
}
