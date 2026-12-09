import type { Role, ThemePreference } from "@prisma/client";

/**
 * Role → permission map. Every module checks permissions, never role names,
 * so adding a role (e.g. HOTEL_MANAGER) means adding it to the Prisma `Role`
 * enum and listing what it may do here — nothing else changes.
 *
 * STAFF run the day-to-day desk: content, reservations, vouchers, reading
 * partner accounts. Anything that moves money, admits a partner, changes the
 * booking rules or manages accounts stays with ADMIN.
 */
const STAFF = ["content.manage", "partners.read", "bookings.decide", "vouchers.redeem", "preferences.own"] as const;

export const ROLE_PERMISSIONS = {
  ADMIN: [...STAFF, "partners.manage", "partners.approveLogin", "ledger.write", "settings.manage", "audit.read", "team.manage"],
  STAFF,
  PARTNER: ["catalog.read", "bookings.create", "bookings.own", "statement.own", "profile.own", "preferences.own", "desk.message"],
} as const satisfies Record<Role, readonly string[]>;

export type Permission = (typeof ROLE_PERMISSIONS)[Role][number];

/** Roles that work in the back office (/admin). */
export const BACK_OFFICE_ROLES = ["ADMIN", "STAFF"] as const satisfies readonly Role[];
export type BackOfficeRole = (typeof BACK_OFFICE_ROLES)[number];

export function isBackOffice(role: Role): role is BackOfficeRole {
  return (BACK_OFFICE_ROLES as readonly Role[]).includes(role);
}

export type Actor = {
  userId: string;
  sessionId: string;
  role: Role;
  email: string;
  name: string;
  /** Set for partner accounts only. */
  partnerId: string | null;
  partnerCode: string | null;
  companyName: string | null;
  /** Panel preferences (see server/preferences). */
  theme: ThemePreference;
  locale: string;
  /** Email copies of in-app notifications (default on). */
  emailNotifications?: boolean;
};

export function can(actor: Pick<Actor, "role"> | null | undefined, permission: Permission): boolean {
  if (!actor) return false;
  return (ROLE_PERMISSIONS[actor.role] as readonly string[]).includes(permission);
}

export class ForbiddenError extends Error {
  constructor(public readonly permission: Permission) {
    super(`Missing permission: ${permission}`);
    this.name = "ForbiddenError";
  }
}

export function assertCan(actor: Actor | null | undefined, permission: Permission): asserts actor is Actor {
  if (!can(actor, permission)) throw new ForbiddenError(permission);
}
