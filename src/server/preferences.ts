import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { assertCan, type Actor } from "@/server/auth/permissions";

/**
 * Personal settings of a signed-in user (admin, staff or partner): panel
 * theme and preferred language. Only ever the actor's own record — there is
 * no way to pass another user id.
 *
 * Languages are stored now so the choice survives the arrival of panel
 * translations; until then the panels render in English.
 */
export const PANEL_LOCALES = ["en", "fr", "tr", "ar"] as const;
export const PANEL_TRANSLATED: readonly (typeof PANEL_LOCALES)[number][] = ["en"];

export const preferencesSchema = z
  .object({
    theme: z.enum(["LIGHT", "DARK", "SYSTEM"]).optional(),
    locale: z.enum(PANEL_LOCALES).optional(),
    emailNotifications: z.boolean().optional(),
  })
  .refine((p) => p.theme !== undefined || p.locale !== undefined || p.emailNotifications !== undefined, "Nothing to change");

export type PreferencesInput = z.input<typeof preferencesSchema>;

export async function updatePreferences(actor: Actor, input: PreferencesInput) {
  assertCan(actor, "preferences.own");
  const data = preferencesSchema.parse(input);
  return prisma.user.update({
    where: { id: actor.userId },
    data,
    select: { theme: true, locale: true, emailNotifications: true },
  });
}
