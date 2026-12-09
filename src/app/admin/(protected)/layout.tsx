import { prisma } from "@/lib/prisma";
import { AdminShell } from "@/components/admin/AdminShell";
import { can, ROLE_PERMISSIONS } from "@/server/auth/permissions";
import { pendingSignInCount } from "@/server/auth/login-approval";
import { requireBackOffice } from "@/server/auth/session";

export const dynamic = "force-dynamic";

export default async function ProtectedAdminLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireBackOffice();
  const [applications, reservations, signIns] = await Promise.all([
    prisma.partnerApplication.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.partnerBooking.count({ where: { status: "PENDING" } }),
    can(actor, "partners.approveLogin") ? pendingSignInCount() : 0,
  ]);

  return (
    <AdminShell
      user={{ name: actor.name, email: actor.email, role: actor.role, theme: actor.theme, locale: actor.locale }}
      permissions={ROLE_PERMISSIONS[actor.role]}
      counts={{ applications, reservations, signIns }}
    >
      {children}
    </AdminShell>
  );
}
