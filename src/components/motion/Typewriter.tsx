"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const reducedQuery = "(prefers-reduced-motion: reduce)";
const subscribe = (cb: () => void) => {
  const mq = window.matchMedia(reducedQuery);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

/**
 * Types each phrase, holds it, erases it, moves to the next. Purely
 * decorative: the full list is given to assistive technology once, in plain
 * text, and people who prefer reduced motion see the first phrase, static.
 */
export function Typewriter({ words, className }: { words: string[]; className?: string }) {
  const reduced = useSyncExternalStore(subscribe, () => window.matchMedia(reducedQuery).matches, () => true);
  const [index, setIndex] = useState(0);
  const [length, setLength] = useState(0);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (reduced || words.length === 0) return;
    const word = words[index % words.length];
    const done = !deleting && length === word.length;
    const empty = deleting && length === 0;
    const delay = done ? 1800 : empty ? 300 : deleting ? 35 : 70;
    const timer = setTimeout(() => {
      if (done) setDeleting(true);
      else if (empty) {
        setDeleting(false);
        setIndex((i) => (i + 1) % words.length);
      } else setLength((n) => n + (deleting ? -1 : 1));
    }, delay);
    return () => clearTimeout(timer);
  }, [reduced, words, index, length, deleting]);

  const word = words[index % words.length] ?? "";
  return (
    <span className={className}>
      <span className="sr-only">{words.join(", ")}</span>
      <span aria-hidden>
        {reduced ? words[0] : word.slice(0, length)}
        {!reduced && <span className="typewriter-caret" />}
      </span>
    </span>
  );
}
