import { PartnerNav } from "@/components/app/PartnerNav";
import { requirePartner } from "@/server/auth/session";
import { unreadCount } from "@/server/notifications";
import { signOutAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function PartnerAppLayout({ children }: { children: React.ReactNode }) {
  const actor = await requirePartner();
  const unread = await unreadCount(actor.userId);
  return (
    <div className="min-h-dvh md:flex">
      <PartnerNav company={actor.companyName ?? actor.name} code={actor.partnerCode ?? ""} unread={unread} signOut={signOutAction} />
      <main className="min-w-0 flex-1 px-4 py-8 sm:px-8 lg:px-12">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
