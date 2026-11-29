import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { ActionForm, Field, SubmitButton } from "@/components/app/forms";
import { Details, PageHeader, Panel } from "@/components/app/ui";
import { siteConfig } from "@/config/site";
import { PASSWORD_MIN_LENGTH } from "@/server/auth/password";
import { requirePartner } from "@/server/auth/session";
import { listOwnSessions } from "@/server/partners/partners";
import { changePasswordAction, revokeSessionAction, updateProfileAction } from "../../actions";
import { MessageDesk } from "@/components/partner/MessageDesk";
import { NotificationSettings } from "@/components/app/NotificationSettings";

export const metadata: Metadata = { title: "Profile" };

const when = (d: Date) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(d);

/** "Chrome on Windows" from a user-agent string — enough to recognise a device. */
function device(ua: string | null): string {
  if (!ua) return "Unknown device";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /Windows/.test(ua) ? "Windows" : /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} on ${os}` : browser;
}

export default async function ProfilePage() {
  const actor = await requirePartner();
  const [partner, sessions] = await Promise.all([
    prisma.partner.findUniqueOrThrow({ where: { id: actor.partnerId! } }),
    listOwnSessions(actor),
  ]);

  return (
    <>
      <PageHeader title="Profile" description="Your contact details, password and signed-in devices." actions={<MessageDesk email={actor.email} />} />

      <NotificationSettings email={actor.email} emailNotifications={actor.emailNotifications ?? true} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Company">
          <Details
            items={[
              ["Company", partner.companyName],
              ["Partner code", partner.code],
              ["Sign-in email", actor.email],
              ["Location", `${partner.city}, ${partner.country}`],
              ["Registration number", partner.registrationNumber],
              ["Partner since", new Intl.DateTimeFormat("en-GB", { dateStyle: "long" }).format(partner.createdAt)],
            ]}
          />
          <p className="mt-6 text-sm text-muted">
            To change the company name, email or registration details, write to {siteConfig.contact.email}. Marwen Travel verifies these changes.
          </p>
        </Panel>

        <Panel title="Contact details">
          <ActionForm action={updateProfileAction} className="space-y-5">
            <Field label="Contact name" name="contactName">
              <input name="contactName" defaultValue={partner.contactName} required minLength={2} maxLength={120} className="input" />
            </Field>
            <Field label="Phone" name="phone">
              <input name="phone" type="tel" defaultValue={partner.phone} required className="input" />
            </Field>
            <Field label="Address" name="address">
              <input name="address" defaultValue={partner.address ?? ""} maxLength={191} className="input" />
            </Field>
            <Field label="Website" name="website">
              <input name="website" type="url" defaultValue={partner.website ?? ""} placeholder="https://" className="input" />
            </Field>
            <SubmitButton pendingLabel="Saving">Save changes</SubmitButton>
          </ActionForm>
        </Panel>

        <Panel title="Password">
          <ActionForm action={changePasswordAction} className="space-y-5" resetOnSuccess>
            <input type="hidden" name="username" value={actor.email} autoComplete="username" />
            <Field label="Current password" name="current">
              <input name="current" type="password" autoComplete="current-password" required className="input" />
            </Field>
            <Field label="New password" name="next" hint={`At least ${PASSWORD_MIN_LENGTH} characters, with letters and numbers.`}>
              <input name="next" type="password" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} required className="input" />
            </Field>
            <Field label="Repeat new password" name="confirm">
              <input name="confirm" type="password" autoComplete="new-password" minLength={PASSWORD_MIN_LENGTH} required className="input" />
            </Field>
            <SubmitButton pendingLabel="Changing">Change password</SubmitButton>
          </ActionForm>
        </Panel>

        <Panel title="Signed-in devices" flush>
          <ul className="divide-y divide-line-soft">
            {sessions.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-4 px-6 py-4">
                <div className="min-w-0 text-sm">
                  <p className="font-semibold text-ink">
                    {device(s.userAgent)}
                    {s.id === actor.sessionId && <span className="ms-2 font-normal text-success">This device</span>}
                  </p>
                  <p className="text-muted">
                    Signed in {when(s.createdAt)}
                    {s.ip ? ` from ${s.ip}` : ""}
                  </p>
                </div>
                {s.id !== actor.sessionId && (
                  <ActionForm action={revokeSessionAction}>
                    <input type="hidden" name="sessionId" value={s.id} />
                    <SubmitButton variant="dangerOutline" pendingLabel="Signing out">Sign out</SubmitButton>
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}
