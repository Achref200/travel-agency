import { prisma } from "@/lib/prisma";
import { PartnerShell } from "@/components/app/PartnerShell";
import { requirePartner } from "@/server/auth/session";

export const dynamic = "force-dynamic";

export default async function PartnerAppLayout({ children }: { children: React.ReactNode }) {
  const actor = await requirePartner();
  const pending = await prisma.partnerBooking.count({ where: { partnerId: actor.partnerId!, status: "PENDING" } });
  return (
    <PartnerShell user={{ name: actor.name, email: actor.email, theme: actor.theme, locale: actor.locale, emailNotifications: actor.emailNotifications }} company={actor.companyName ?? actor.name} code={actor.partnerCode ?? ""} pending={pending}>
      <div className="mx-auto max-w-6xl">{children}</div>
    </PartnerShell>
  );
}
