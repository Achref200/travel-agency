import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader, Panel } from "@/components/app/ui";
import { cn } from "@/lib/utils";
import { requireBackOffice } from "@/server/auth/session";
import { listNotifications } from "@/server/notifications";
import { markAdminNotificationsReadAction } from "../platform-actions";
import { NotificationSettings } from "@/components/app/NotificationSettings";

export const metadata: Metadata = { title: "Notifications" };

const when = (d: Date) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(d);

export default async function AdminNotificationsPage() {
  const actor = await requireBackOffice();
  const items = await listNotifications(actor.userId, 100);
  const unread = items.some((n) => !n.readAt);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Notifications"
        description="New applications, reservation requests and withdrawals."
        actions={
          unread ? (
            <form action={markAdminNotificationsReadAction}>
              <button type="submit" className="h-11 rounded-sm border border-ink px-4 text-sm font-medium hover:bg-soft active:scale-[0.98] md:h-10">
                Mark all as read
              </button>
            </form>
          ) : undefined
        }
      />
      <NotificationSettings email={actor.email} emailNotifications={actor.emailNotifications ?? true} />
      <Panel flush>
        {items.length === 0 ? (
          <EmptyState title="Nothing yet" />
        ) : (
          <ul className="divide-y divide-line-soft">
            {items.map((n) => (
              <li key={n.id}>
                <Link href={n.href ?? "/admin"} className="flex items-start gap-3 px-6 py-4 hover:bg-soft">
                  <span className={cn("mt-2 size-2 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-brand")} />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-sm", !n.readAt && "font-semibold")}>{n.title}</span>
                    {n.body && <span className="block truncate text-sm text-muted">{n.body}</span>}
                  </span>
                  <span className="shrink-0 text-xs text-muted">{when(n.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
