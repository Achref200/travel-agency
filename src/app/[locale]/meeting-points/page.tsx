import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PlaneLanding, UserCheck, Sofa, Plane } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { PageHeader } from "@/components/layout/PageHeader";
import { Section } from "@/components/ui/Section";
import { CtaBand } from "@/components/sections/CtaBand";

const steps = [
  { key: "land", Icon: PlaneLanding },
  { key: "meet", Icon: UserCheck },
  { key: "relax", Icon: Sofa },
] as const;

const airports = [
  { code: "IST", name: "Istanbul Airport" },
  { code: "SAW", name: "Sabiha Gökçen" },
  { code: "AYT", name: "Antalya" },
  { code: "BJV", name: "Bodrum" },
  { code: "ADB", name: "Izmir" },
  { code: "DLM", name: "Dalaman" },
] as const;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "Meta" });
  return pageMetadata({
    locale,
    path: "/meeting-points",
    title: t("meetingPoints.title"),
    description: t("meetingPoints.description"),
  });
}

export default async function MeetingPointsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "MeetingPoints" });

  return (
    <>
      <PageHeader
        eyebrow={t("eyebrow")}
        title={t("title")}
        subtitle={t("subtitle")}
      />

      <Section tone="canvas">
        <h2 className="text-center font-bold text-3xl md:text-4xl">
          {t("steps.title")}
        </h2>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {steps.map((s, i) => (
            <div key={s.key}>
              <div className="relative h-full rounded-md border border-line bg-surface p-8">
                <span className="absolute end-6 top-6 font-bold text-5xl text-line">
                  {i + 1}
                </span>
                <span className="inline-flex size-12 items-center justify-center rounded-full bg-brand-soft text-brand">
                  <s.Icon className="size-6" />
                </span>
                <h3 className="mt-5 text-xl">{t(`steps.${s.key}.title`)}</h3>
                <p className="mt-2.5 text-sm leading-relaxed text-muted">
                  {t(`steps.${s.key}.desc`)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section tone="surface">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {airports.map((a) => (
            <div key={a.code}>
              <div className="flex items-center gap-4 rounded-xl border border-line bg-canvas p-5">
                <span className="inline-flex size-11 items-center justify-center rounded-full bg-brand-soft text-brand">
                  <Plane className="size-5" />
                </span>
                <span>
                  <span className="block font-medium text-ink">{a.name}</span>
                  <span className="text-sm tracking-wider text-faint">
                    {a.code}
                  </span>
                </span>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <CtaBand />
    </>
  );
}
