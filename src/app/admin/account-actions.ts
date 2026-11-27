"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { rateLimit } from "@/lib/rate-limit";
import { formText, type ActionResult } from "@/server/action-result";
import { setPasswordWithToken } from "@/server/auth/accounts";
import { isBackOffice } from "@/server/auth/permissions";
import { HOME_PATH, startSession } from "@/server/auth/session";

/** Team members activate their account or reset their password from an emailed link. */
export async function setTeamPasswordAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const password = formText(form, "password");
  if (password !== formText(form, "confirm")) {
    return { ok: false, error: "The two passwords do not match.", fieldErrors: { confirm: "Does not match." } };
  }
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!rateLimit(`set-password:${ip}`, 10, 15 * 60_000).ok) return { ok: false, error: "Too many attempts. Try again later." };

  const result = await setPasswordWithToken(formText(form, "token"), password);
  if (!result.ok) return { ok: false, error: result.error, fieldErrors: { password: result.error } };
  await startSession(result.user);
  redirect(isBackOffice(result.user.role) ? "/admin" : HOME_PATH[result.user.role]);
}
