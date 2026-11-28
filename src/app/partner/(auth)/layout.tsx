import Link from "next/link";
import { siteConfig } from "@/config/site";

export default function PartnerAuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="hidden flex-col justify-between bg-sea p-12 text-canvas lg:flex">
        <Link href="/" className="text-xl font-semibold">
          {siteConfig.name}
          <span className="text-gold">.</span>
        </Link>
        <div className="max-w-sm">
          <p className="text-[1.65rem] font-medium leading-snug">Book Istanbul for your clients, with every euro accounted for.</p>
          <p className="mt-4 text-sm leading-relaxed text-canvas/65">
            Your balance, your reservations and every voucher in one place, shared with the Marwen Travel team in real time.
          </p>
        </div>
        <p className="text-xs text-canvas/50">
          Partner support: {siteConfig.contact.phoneDisplay} or {siteConfig.contact.email}
        </p>
      </aside>
      <main className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
