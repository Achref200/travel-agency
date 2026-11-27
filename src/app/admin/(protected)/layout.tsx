import { prisma } from "@/lib/prisma";
import { AdminNav } from "@/components/admin/AdminNav";
import { requireAdmin } from "@/server/auth/session";
import { unreadCount } from "@/server/notifications";

export const dynamic = "force-dynamic";

export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  const [applications, reservations, unread] = await Promise.all([
    prisma.partnerApplication.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.partnerBooking.count({ where: { status: "PENDING" } }),
    unreadCount(session.userId),
  ]);

  return (
    <div className="min-h-dvh md:flex">
      <AdminNav email={session.email} counts={{ applications, reservations, unread }} />
      <main className="min-w-0 flex-1 p-4 sm:p-6 md:p-10">{children}</main>
    </div>
  );
}
