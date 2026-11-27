import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { EmptyState, FilterBar, FilterField, filterInput, PageHeader, Pagination, Panel, Table, Td, Th, withParams } from "@/components/app/ui";
import { requireBackOffice } from "@/server/auth/session";

export const metadata: Metadata = { title: "Audit log" };

const PAGE = 50;
const when = (d: Date) => new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "medium", timeZone: "Europe/Istanbul" }).format(d);

/** Human wording for the actions the platform records. */
const ACTIONS: Record<string, string> = {
  "auth.login": "Signed in",
  "auth.login_failed": "Failed sign-in",
  "auth.set_password": "Activated account",
  "auth.reset_password": "Reset password",
  "auth.reset_requested": "Requested password reset",
  "auth.password_changed": "Changed password",
  "auth.session_revoked": "Signed out a device",
  "application.submitted": "Application submitted",
  "application.email_verified": "Application email confirmed",
  "application.approved": "Application approved",
  "application.rejected": "Application rejected",
  "partner.updated": "Partner details edited",
  "partner.profile_updated": "Partner edited own profile",
  "partner.suspended": "Partner suspended",
  "partner.reactivated": "Partner reactivated",
  "partner.activation_resent": "Invitation resent",
  "ledger.deposit": "Deposit recorded",
  "ledger.withdrawal": "Withdrawal recorded",
  "ledger.adjustment": "Adjustment recorded",
  "ledger.reversed": "Entry reversed",
  "booking.requested": "Reservation requested",
  "booking.approved": "Reservation confirmed",
  "booking.rejected": "Reservation declined",
  "booking.cancelled": "Reservation cancelled",
  "voucher.redeemed": "Voucher used",
  "voucher.reuse_attempt": "Used voucher presented again",
  "voucher.forged_scan": "Forged voucher QR scanned",
  "settings.window_days": "Booking window changed",
  "settings.blackout_added": "Closed period added",
  "settings.blackout_removed": "Closed period removed",
  "team.invited": "Team member invited",
  "team.invite_resent": "Team invitation resent",
  "team.suspended": "Team member suspended",
  "team.reactivated": "Team member reactivated",
};

const ALERTS = new Set(["auth.login_failed", "voucher.reuse_attempt", "voucher.forged_scan"]);

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ action?: string; q?: string; page?: string }> }) {
  await requireBackOffice("audit.read");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where = {
    ...(sp.action ? { action: sp.action } : {}),
    ...(sp.q ? { OR: [{ entityId: { contains: sp.q } }, { actorId: { contains: sp.q } }, { ip: { contains: sp.q } }] } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE }),
    prisma.auditLog.count({ where }),
  ]);
  const actorIds = [...new Set(rows.map((r) => r.actorId).filter((x): x is string => Boolean(x)))];
  const users = new Map((await prisma.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, email: true } })).map((u) => [u.id, u.email]));

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Audit log" description="Every sensitive action on the platform, append-only. Failed sign-ins and voucher reuse attempts are highlighted." />
      <Panel flush>
        <FilterBar action="/admin/audit">
          <FilterField label="Action">
            <select name="action" defaultValue={sp.action ?? ""} className={filterInput}>
              <option value="">All actions</option>
              {Object.entries(ACTIONS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Record, user id or IP">
            <input name="q" defaultValue={sp.q} className={`${filterInput} w-56`} />
          </FilterField>
        </FilterBar>
        {rows.length === 0 ? (
          <EmptyState title="Nothing recorded for these filters" />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>When</Th>
                <Th>Action</Th>
                <Th>By</Th>
                <Th>Record</Th>
                <Th>Details</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className={ALERTS.has(r.action) ? "bg-danger/[0.04]" : undefined}>
                  <Td className="whitespace-nowrap text-muted tabular-nums">{when(r.createdAt)}</Td>
                  <Td className={ALERTS.has(r.action) ? "font-semibold text-danger" : "font-medium"}>{ACTIONS[r.action] ?? r.action}</Td>
                  <Td className="text-sm">
                    {r.actorId ? users.get(r.actorId) ?? r.actorId : <span className="text-muted">Visitor</span>}
                    {r.ip && <span className="block text-xs text-muted">{r.ip}</span>}
                  </Td>
                  <Td className="text-xs text-muted">
                    {r.entity}
                    {r.entityId && <span className="block tabular-nums">{r.entityId}</span>}
                  </Td>
                  <Td className="max-w-[20rem] text-xs text-muted">
                    <code className="block truncate" title={r.data ? JSON.stringify(r.data) : undefined}>
                      {r.data ? JSON.stringify(r.data) : ""}
                    </code>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
        <Pagination page={page} pages={Math.max(1, Math.ceil(total / PAGE))} total={total} href={(p) => withParams("/admin/audit", sp, { page: p })} />
      </Panel>
    </div>
  );
}
