import { prisma } from "@/lib/prisma";
import { AdminShell } from "@/components/admin/AdminShell";
import { ROLE_PERMISSIONS } from "@/server/auth/permissions";
import { requireBackOffice } from "@/server/auth/session";

export const dynamic = "force-dynamic";

export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireBackOffice();
  const [applications, reservations] = await Promise.all([
    prisma.partnerApplication.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.partnerBooking.count({ where: { status: "PENDING" } }),
  ]);

  return (
    <AdminShell
      user={{ name: actor.name, email: actor.email, role: actor.role, theme: actor.theme, locale: actor.locale, emailNotifications: actor.emailNotifications }}
      permissions={ROLE_PERMISSIONS[actor.role]}
      counts={{ applications, reservations }}
    >
      {children}
    </AdminShell>
  );
}
