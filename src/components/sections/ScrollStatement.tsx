import { useTranslations } from "next-intl";

/**
 * Marwen's promise in one large sentence whose words light up, in reading
 * order, as the section scrolls through the viewport. Pure CSS
 * (scroll-driven animations, see .scroll-words in globals.css): no scroll
 * listeners. Where unsupported, or with reduced motion, the text is simply
 * fully visible.
 */
export function ScrollStatement() {
  const t = useTranslations("Home");
  const words = t("statement").split(" ");
  return (
    <section className="scroll-statement bg-brand">
      <div className="shell py-24 md:py-32">
        <p className="scroll-words max-w-4xl text-[1.75rem] font-bold leading-[1.25] tracking-tight text-white sm:text-4xl md:text-[2.75rem]">
          {words.map((word, i) => (
            <span key={i} style={{ "--p": (i / words.length).toFixed(3) } as React.CSSProperties}>
              {word}{" "}
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}
