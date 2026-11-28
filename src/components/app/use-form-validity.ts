"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";

/**
 * Live validity of a <form>, from the browser's own constraint validation
 * (required, type=email, minLength, pattern…). Re-evaluated on every input and
 * change, and after React re-renders fields. Submit buttons use it so they
 * can only be pressed when the form can actually be accepted.
 */
export function useFormValidity(ref: RefObject<HTMLFormElement | null>): boolean {
  const [valid, setValid] = useState(false);
  const evaluate = useCallback(() => setValid(ref.current?.checkValidity() ?? false), [ref]);

  useEffect(() => {
    const form = ref.current;
    if (!form) return;
    evaluate();
    const afterReset = () => requestAnimationFrame(evaluate);
    form.addEventListener("input", evaluate);
    form.addEventListener("change", evaluate);
    form.addEventListener("reset", afterReset);
    // Fields can appear or disappear (dialogs, conditional inputs).
    const observer = new MutationObserver(evaluate);
    observer.observe(form, { childList: true, subtree: true, attributes: true, attributeFilter: ["required", "disabled", "value"] });
    return () => {
      form.removeEventListener("input", evaluate);
      form.removeEventListener("change", evaluate);
      form.removeEventListener("reset", afterReset);
      observer.disconnect();
    };
  }, [ref, evaluate]);

  return valid;
}
