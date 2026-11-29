"use client";

import { useCallback, useEffect, useState } from "react";
import { ResultOverlay, type ResultTone } from "./ResultOverlay";

/**
 * Shows a result card once when a page is reached right after an action
 * (e.g. ?requested=1), then removes that parameter from the address so a
 * refresh or the back button does not replay it.
 */
export function ArrivalResult({ tone, title, body, param }: { tone: ResultTone; title: string; body?: string; param: string }) {
  const [open, setOpen] = useState(true);
  const close = useCallback(() => setOpen(false), []);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has(param)) {
      url.searchParams.delete(param);
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
  }, [param]);
  return <ResultOverlay open={open} tone={tone} title={title} body={body} onClose={close} />;
}
