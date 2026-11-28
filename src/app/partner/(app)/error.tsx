"use client";

import { useEffect } from "react";
import { ErrorState } from "@/components/app/states";
import { buttonStyles } from "@/components/app/ui";

/** A failed page load: say so plainly, offer a retry, keep the reference for support. */
export default function SegmentError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <ErrorState
      title="This page could not be loaded"
      body="Your data is safe. This is usually a short connection problem — try again in a moment."
      reference={error.digest}
      action={
        <button type="button" onClick={reset} className={buttonStyles.primary}>
          Try again
        </button>
      }
    />
  );
}
