import { redirect } from "next/navigation";

/** The catalogue now has one page per service; keep old `?tab=` links working. */
export default async function CatalogIndex({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const { tab, q } = await searchParams;
  const section = tab === "experiences" ? "experiences" : tab === "transfers" ? "transfers" : "hotels";
  redirect(`/partner/catalog/${section}${q ? `?q=${encodeURIComponent(q)}` : ""}`);
}
