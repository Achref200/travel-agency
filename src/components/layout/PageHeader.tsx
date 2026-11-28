import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Inner-page header (design system): bold title, muted lead, no eyebrow label
 * and no entrance animation. `eyebrow` is accepted for existing call sites
 * and intentionally not rendered.
 */
export function PageHeader({
  title,
  subtitle,
  children,
  className,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("border-b border-line-soft bg-canvas", className)}>
      <div className="shell py-12 md:py-16">
        <h1 className="max-w-3xl text-[2.25rem] font-bold leading-[1.1] tracking-tight md:text-5xl">{title}</h1>
        {subtitle && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-body">{subtitle}</p>}
        {children}
      </div>
    </section>
  );
}
