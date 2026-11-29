import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader, Panel } from "@/components/app/ui";
import { cn } from "@/lib/utils";
import { requirePartner } from "@/server/auth/session";
import { listNotifications } from "@/server/notifications";
import { markNotificationsReadAction } from "../../actions";
import { NotificationSettings } from "@/components/app/NotificationSettings";

export const metadata: Metadata = { title: "Notifications" };

const when = (d: Date) => new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(d);

export default async function NotificationsPage() {
  const actor = await requirePartner();
  const items = await listNotifications(actor.userId);
  const unread = items.some((n) => !n.readAt);

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Decisions on your requests, balance movements and voucher use."
        actions={
          unread ? (
            <form action={markNotificationsReadAction}>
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
          <EmptyState title="Nothing yet">You will be notified here when Marwen Travel confirms a reservation or records a payment.</EmptyState>
        ) : (
          <ul className="divide-y divide-line-soft">
            {items.map((n) => {
              const body = (
                <>
                  <span className={cn("mt-2 size-2 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-brand")} aria-label={n.readAt ? undefined : "Unread"} />
                  <span className="min-w-0 flex-1">
                    <span className={cn("block text-sm", n.readAt ? "text-ink" : "font-semibold text-ink")}>{n.title}</span>
                    {n.body && <span className="block truncate text-sm text-muted">{n.body}</span>}
                  </span>
                  <span className="shrink-0 text-xs text-muted">{when(n.createdAt)}</span>
                </>
              );
              return (
                <li key={n.id}>
                  {n.href ? (
                    <Link href={n.href} className="flex items-start gap-3 px-6 py-4 hover:bg-soft">
                      {body}
                    </Link>
                  ) : (
                    <div className="flex items-start gap-3 px-6 py-4">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </>
  );
}
