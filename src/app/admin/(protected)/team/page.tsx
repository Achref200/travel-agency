import type { Metadata } from "next";
import { ConfirmAction } from "@/components/app/ConfirmAction";
import { ActionForm, Field, SubmitButton } from "@/components/app/forms";
import { Badge, PageHeader, Panel, Table, Td, Th } from "@/components/app/ui";
import { requireBackOffice } from "@/server/auth/session";
import { listTeam } from "@/server/team";
import { inviteMemberAction, resendInviteAction, setMemberRoleAction, setMemberSuspendedAction } from "../platform-actions";

export const metadata: Metadata = { title: "Team" };

const when = (d: Date) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(d);

export default async function TeamPage() {
  const actor = await requireBackOffice("team.manage");
  const team = await listTeam(actor);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Team"
        description="Marwen Travel’s own accounts. Staff handle reservations, vouchers and website content; only administrators move money, admit partners, change booking rules or manage this list."
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Panel flush>
          <Table>
            <thead>
              <tr>
                <Th>Person</Th>
                <Th>Role</Th>
                <Th>Status</Th>
                <Th>Last sign-in</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {team.map((u) => {
                const suspended = u.status === "SUSPENDED";
                return (
                  <tr key={u.id}>
                    <Td>
                      <span className="font-semibold">{u.name}</span>
                      {u.id === actor.userId && <span className="ms-2 text-xs text-muted">You</span>}
                      <span className="block text-xs text-muted">{u.email}</span>
                    </Td>
                    <Td>{u.role === "ADMIN" ? "Administrator" : "Staff"}</Td>
                    <Td>
                      {suspended ? <Badge tone="red">Suspended</Badge> : u.activated ? <Badge tone="green">Active</Badge> : <Badge tone="gold">Invitation sent</Badge>}
                    </Td>
                    <Td className="text-sm text-muted">{u.lastLoginAt ? when(u.lastLoginAt) : "Never"}</Td>
                    <Td align="right">
                      <div className="flex justify-end gap-1">
                        {!u.activated && !suspended && (
                          <ConfirmAction
                            trigger="Resend"
                            triggerVariant="ghost"
                            title={`Send a new invitation to ${u.name}?`}
                            description="Earlier links stop working."
                            confirmLabel="Send invitation"
                            action={resendInviteAction}
                            hidden={{ userId: u.id }}
                          />
                        )}
                        {u.id !== actor.userId && !suspended && (
                          <ConfirmAction
                            trigger={u.role === "ADMIN" ? "Make staff" : "Make admin"}
                            triggerVariant="ghost"
                            title={u.role === "ADMIN" ? `Make ${u.name} staff?` : `Make ${u.name} an administrator?`}
                            description={
                              u.role === "ADMIN"
                                ? "They keep the desk (reservations, vouchers, content) but lose money, approvals, booking rules and team management."
                                : "They get full access: money, partner approvals, booking rules, audit and team management."
                            }
                            confirmLabel={u.role === "ADMIN" ? "Make staff" : "Make administrator"}
                            action={setMemberRoleAction}
                            hidden={{ userId: u.id, role: u.role === "ADMIN" ? "STAFF" : "ADMIN" }}
                          />
                        )}
                        {u.id !== actor.userId && (
                          <ConfirmAction
                            trigger={suspended ? "Reactivate" : "Suspend"}
                            triggerVariant="ghost"
                            title={suspended ? `Reactivate ${u.name}?` : `Suspend ${u.name}?`}
                            description={suspended ? "They can sign in again." : "They are signed out everywhere and cannot sign in. Nothing they did is changed."}
                            confirmLabel={suspended ? "Reactivate" : "Suspend"}
                            confirmVariant={suspended ? "primary" : "danger"}
                            action={setMemberSuspendedAction}
                            hidden={{ userId: u.id, suspend: suspended ? "0" : "1" }}
                          />
                        )}
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </Panel>

        <Panel title="Add a team member">
          <ActionForm action={inviteMemberAction} className="space-y-4" resetOnSuccess>
            <Field label="Full name" name="name">
              <input name="name" required minLength={2} maxLength={120} className="input" />
            </Field>
            <Field label="Work email" name="email">
              <input name="email" type="email" required className="input" />
            </Field>
            <Field label="Role" name="role">
              <select name="role" defaultValue="STAFF" className="input">
                <option value="STAFF">Staff</option>
                <option value="ADMIN">Administrator</option>
              </select>
            </Field>
            <SubmitButton className="w-full" pendingLabel="Inviting">Send invitation</SubmitButton>
            <p className="text-xs text-muted">They receive a single-use link to choose their own password.</p>
          </ActionForm>
        </Panel>
      </div>
    </div>
  );
}
