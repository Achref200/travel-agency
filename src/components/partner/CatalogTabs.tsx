import Link from "next/link";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "hotels", label: "Hotels", href: "/partner/catalog/hotels" },
  { key: "experiences", label: "Experiences", href: "/partner/catalog/experiences" },
  { key: "transfers", label: "Transfers", href: "/partner/catalog/transfers" },
] as const;

/**
 * Phones: switch between the three catalogues in one tap (the "Book" tab of
 * the bottom bar opens Hotels). Desktop has them in the sidebar.
 */
export function CatalogTabs({ current }: { current: (typeof TABS)[number]["key"] }) {
  return (
    <nav aria-label="Catalogue" className="mb-5 grid grid-cols-3 rounded-full bg-soft p-1 md:hidden">
      {TABS.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={current === t.key ? "page" : undefined}
          className={cn(
            "flex h-9 items-center justify-center rounded-full text-sm font-medium transition-colors",
            current === t.key ? "bg-surface text-ink shadow-card" : "text-muted",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
