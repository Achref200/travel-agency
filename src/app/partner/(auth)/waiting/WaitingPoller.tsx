"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { signInStatusAction } from "../../actions";

/** Checks every few seconds whether Marwen answered; moves on as soon as he does. */
export function WaitingPoller({ next }: { next: string }) {
  const router = useRouter();
  useEffect(() => {
    let stopped = false;
    const tick = async () => {
      const state = await signInStatusAction().catch(() => "pending" as const);
      if (stopped) return;
      if (state === "active") router.replace(next);
      else if (state !== "pending") router.refresh();
    };
    const timer = setInterval(tick, 4000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [next, router]);
  return null;
}
