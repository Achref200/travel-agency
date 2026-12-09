import type { Metadata } from "next";
import Link from "next/link";
import { ConfirmAction } from "@/components/app/ConfirmAction";
import { Badge, EmptyState, PageHeader, Panel, Table, Td, Th, type Tone } from "@/components/app/ui";
import { sessionState } from "@/server/auth/approval-time";
import { listSignInRequests } from "@/server/auth/login-approval";
import { requireBackOffice } from "@/server/auth/session";
import { getLoginCutoffHour } from "@/server/settings";
import { approveSignInAction, refuseSignInAction } from "../platform-actions";

export const metadata: Metadata = { title: "Sign-in requests" };
export const dynamic = "force-dynamic";

const WHEN = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Tunis", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const TIME = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Tunis", hour: "2-digit", minute: "2-digit" });

const STATE: Record<string, { label: string; tone: Tone }> = {
  active: { label: "Signed in", tone: "green" },
  denied: { label: "Refused", tone: "red" },
  expired: { label: "Ended", tone: "grey" },
  revoked: { label: "Signed out", tone: "grey" },
  pending: { label: "Waiting", tone: "gold" },
};

/** "Chrome on Windows" from a user-agent string; enough to spot an unknown device. */
function device(ua: string | null): string {
  if (!ua) return "Unknown browser";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "unknown system";
  return `${browser} on ${os}`;
}

export default async function SignInRequestsPage() {
  const actor = await requireBackOffice("partners.approveLogin");
  const [{ pending, recent }, cutoffHour] = await Promise.all([listSignInRequests(actor), getLoginCutoffHour()]);
  const now = new Date();
  const cutoff = `${String(cutoffHour).padStart(2, "0")}:00`;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        title="Sign-in requests"
        description={`A partner can use the partner space only after you approve the sign-in. Approved sessions end at ${cutoff} Tunis time. Refuse anything you do not recognise.`}
      />

      <Panel title="Waiting for you" flush>
        {pending.length === 0 ? (
          <EmptyState title="No sign-in is waiting">New requests appear here and in your notifications. They expire after 15 minutes.</EmptyState>
        ) : (
          <ul className="divide-y divide-line-soft">
            {pending.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {s.user.partner ? (
                      <Link href={`/admin/partners/${s.user.partner.id}`} className="underline-offset-4 hover:underline">
                        {s.user.partner.companyName}
                      </Link>
                    ) : (
                      s.user.name
                    )}
                    {s.user.partner && <span className="ms-2 text-sm font-normal text-muted">{s.user.partner.code}</span>}
                  </p>
                  <p className="break-all text-sm text-muted">{s.user.email}</p>
                  <p className="mt-1 text-sm">
                    {WHEN.format(s.createdAt)} · <span dir="ltr">IP {s.ip ?? "unknown"}</span> · {device(s.userAgent)} · expires {TIME.format(s.expiresAt)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <ConfirmAction
                    trigger="Refuse"
                    triggerVariant="dangerOutline"
                    title="Refuse this sign-in?"
                    description="The request ends and that device stays signed out. The partner can try again."
                    confirmLabel="Refuse sign-in"
                    confirmVariant="danger"
                    action={refuseSignInAction}
                    hidden={{ id: s.id }}
                  />
                  <ConfirmAction
                    trigger="Approve"
                    triggerVariant="primary"
                    title={`Approve ${s.user.partner?.companyName ?? s.user.name}?`}
                    description={`They can use the partner space on this device until ${cutoff} Tunis time today (one hour if it is already past ${cutoff}).`}
                    confirmLabel="Approve sign-in"
                    action={approveSignInAction}
                    hidden={{ id: s.id }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Recent answers" className="mt-6" flush>
        {recent.length === 0 ? (
          <EmptyState title="No sign-in answered yet" />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Partner</Th>
                <Th>Requested</Th>
                <Th>Device</Th>
                <Th>Status</Th>
                <Th align="right"> </Th>
              </tr>
            </thead>
            <tbody>
              {recent.map((s) => {
                const state = sessionState(s, true, now);
                return (
                  <tr key={s.id}>
                    <Td>
                      <span className="font-semibold">{s.user.partner?.companyName ?? s.user.name}</span>
                      <span className="block text-sm text-muted">{s.user.email}</span>
                    </Td>
                    <Td>{WHEN.format(s.createdAt)}</Td>
                    <Td>
                      {device(s.userAgent)}
                      <span className="block text-sm text-muted" dir="ltr">
                        {s.ip ?? "unknown IP"}
                      </span>
                    </Td>
                    <Td>
                      <Badge tone={STATE[state].tone}>{STATE[state].label}</Badge>
                      {state === "active" && <span className="block text-sm text-muted">until {TIME.format(s.expiresAt)}</span>}
                    </Td>
                    <Td align="right">
                      {state === "active" && (
                        <ConfirmAction
                          trigger="Sign out"
                          triggerVariant="ghost"
                          title="End this session now?"
                          description="The partner is signed out on that device immediately."
                          confirmLabel="End session"
                          confirmVariant="danger"
                          action={refuseSignInAction}
                          hidden={{ id: s.id }}
                        />
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Panel>
    </div>
  );
}
