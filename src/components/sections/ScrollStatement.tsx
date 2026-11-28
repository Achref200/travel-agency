import { useTranslations } from "next-intl";

/**
 * Marwen's promise as one large sentence that fills from grey to ink, word by
 * word in reading order, as it scrolls through the viewport. Pure CSS
 * (scroll-driven animations, .scroll-words in globals.css): where that is
 * unsupported, or with reduced motion, the text is simply fully visible.
 */
export function ScrollStatement() {
  const t = useTranslations("Home");
  const words = t("statement").split(" ");
  return (
    <section className="scroll-statement">
      <div className="shell py-28 md:py-40">
        <p className="scroll-words mx-auto max-w-5xl text-balance text-center text-[1.85rem] font-bold leading-[1.18] tracking-[-0.02em] text-ink sm:text-[2.5rem] md:text-[3.25rem]">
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
