import { useTranslations } from "next-intl";
import { Section } from "@/components/ui/Section";
import { SectionHeading } from "@/components/ui/SectionHeading";

/** The partnership is a real sequence (apply → fund → book), so it is numbered. */
export function HowItWorks({ tone = "shell" }: { tone?: "shell" | "canvas" }) {
  const t = useTranslations("Home.how");
  const steps = (["apply", "fund", "book"] as const).map((k) => ({ title: t(`steps.${k}.title`), body: t(`steps.${k}.body`) }));
  return (
    <Section tone={tone}>
      <SectionHeading title={t("title")} />
      <div className="relative mt-8">
        {/* Hairline track with a navy line that fills as the steps scroll into view. */}
        <div aria-hidden className="absolute inset-x-0 top-0 hidden h-0.5 bg-line md:block">
          <div className="progress-line h-full bg-brand" />
        </div>
      <ol className="grid gap-8 md:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className="reveal border-t-2 border-brand pt-5 md:border-t-0">
            <span className="text-sm font-semibold tabular-nums text-brand">{i + 1}</span>
            <h3 className="mt-1 text-lg font-semibold text-ink">{s.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-body">{s.body}</p>
          </li>
        ))}
      </ol>
      </div>
    </Section>
  );
}
