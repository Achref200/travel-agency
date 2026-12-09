import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { audit } from "@/server/audit";
import { DEFAULT_WINDOW_DAYS, parseDateOnly, type BlackoutRule } from "@/server/availability";
import { DomainError } from "@/server/db";
import { assertCan, type Actor } from "@/server/auth/permissions";
import { DEFAULT_CUTOFF_HOUR } from "@/server/auth/approval-time";
import { CURRENCIES, DEFAULT_CURRENCY, isCurrency, type Currency } from "@/server/money";

const WINDOW_KEY = "booking.windowDays";
const CUTOFF_KEY = "auth.partnerCutoffHour";
const CURRENCIES_KEY = "money.currencies";

/** Currencies offered for new prices and deposits, default currency first. Defaults to TND only. */
export async function getOfferedCurrencies(): Promise<Currency[]> {
  const row = await prisma.setting.findUnique({ where: { key: CURRENCIES_KEY } });
  const stored = Array.isArray(row?.value) ? row.value.filter(isCurrency) : [];
  return CURRENCIES.filter((c) => c === DEFAULT_CURRENCY || stored.includes(c));
}

export async function setOfferedCurrencies(actor: Actor, currencies: string[]): Promise<void> {
  assertCan(actor, "settings.manage");
  const value = CURRENCIES.filter((c) => c === DEFAULT_CURRENCY || currencies.includes(c));
  await prisma.setting.upsert({ where: { key: CURRENCIES_KEY }, update: { value }, create: { key: CURRENCIES_KEY, value } });
  await audit({ actor, action: "settings.currencies", entity: "Setting", entityId: CURRENCIES_KEY, data: { value } });
}

/** Hour (Tunisia time) when every approved partner session ends. */
export async function getLoginCutoffHour(): Promise<number> {
  const row = await prisma.setting.findUnique({ where: { key: CUTOFF_KEY } });
  return typeof row?.value === "number" ? row.value : DEFAULT_CUTOFF_HOUR;
}

export async function setLoginCutoffHour(actor: Actor, hour: number): Promise<void> {
  assertCan(actor, "settings.manage");
  const value = z.number().int().min(1).max(23).parse(hour);
  await prisma.setting.upsert({ where: { key: CUTOFF_KEY }, update: { value }, create: { key: CUTOFF_KEY, value } });
  await audit({ actor, action: "settings.partner_cutoff", entity: "Setting", entityId: CUTOFF_KEY, data: { value } });
}

export type BookingRules = { windowDays: number; rules: BlackoutRule[] };

export async function getBookingRules(): Promise<BookingRules> {
  const [setting, periods] = await Promise.all([
    prisma.setting.findUnique({ where: { key: WINDOW_KEY } }),
    prisma.blackoutPeriod.findMany({ orderBy: { startDate: "asc" } }),
  ]);
  const windowDays = typeof setting?.value === "number" ? setting.value : DEFAULT_WINDOW_DAYS;
  return { windowDays, rules: periods };
}

export async function listBlackouts() {
  return prisma.blackoutPeriod.findMany({ orderBy: { startDate: "asc" } });
}

export async function setWindowDays(actor: Actor, days: number): Promise<void> {
  assertCan(actor, "settings.manage");
  const value = z.number().int().min(7).max(365).parse(days);
  await prisma.setting.upsert({ where: { key: WINDOW_KEY }, update: { value }, create: { key: WINDOW_KEY, value } });
  await audit({ actor, action: "settings.window_days", entity: "Setting", entityId: WINDOW_KEY, data: { value } });
}

export const blackoutSchema = z.object({
  label: z.string().trim().min(2).max(120),
  startDate: z.string(),
  endDate: z.string(),
  recurring: z.boolean(),
});

export async function addBlackout(actor: Actor, input: z.infer<typeof blackoutSchema>) {
  assertCan(actor, "settings.manage");
  const data = blackoutSchema.parse(input);
  const startDate = parseDateOnly(data.startDate);
  const endDate = parseDateOnly(data.endDate);
  if (!startDate || !endDate) throw new DomainError("invalid_date", "Enter valid dates.");
  // Recurring ranges may wrap over New Year (28 Dec → 2 Jan); one-off ones may not.
  if (!data.recurring && endDate < startDate) throw new DomainError("invalid_range", "The end date is before the start date.");
  const row = await prisma.blackoutPeriod.create({ data: { label: data.label, startDate, endDate, recurring: data.recurring } });
  await audit({ actor, action: "settings.blackout_added", entity: "BlackoutPeriod", entityId: row.id, data: { ...data } });
  return row;
}

export async function removeBlackout(actor: Actor, id: string): Promise<void> {
  assertCan(actor, "settings.manage");
  const row = await prisma.blackoutPeriod.delete({ where: { id } });
  await audit({ actor, action: "settings.blackout_removed", entity: "BlackoutPeriod", entityId: id, data: { label: row.label } });
}
