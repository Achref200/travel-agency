"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";
import { toast } from "sonner";

const subscribe = (onChange: () => void) => {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
};

/**
 * Persistent snackbar while the browser is offline, and a toast when the
 * connection comes back — so nobody fills a form that cannot be sent.
 * Server snapshot is "online", so nothing renders until hydration.
 */
export function NetworkStatus({
  offline = "You are offline. Changes cannot be saved until the connection is back.",
  back = "Back online.",
}: {
  offline?: string;
  back?: string;
}) {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  const wasOffline = useRef(false);

  useEffect(() => {
    if (!online) wasOffline.current = true;
    else if (wasOffline.current) {
      wasOffline.current = false;
      toast.success(back);
    }
  }, [online, back]);

  if (online) return null;
  return (
    <div role="status" aria-live="polite" className="fixed inset-x-4 bottom-4 z-[60] mx-auto flex max-w-md items-center gap-3 rounded-md bg-ink px-4 py-3 text-sm text-canvas shadow-card">
      <WifiOff className="size-4 shrink-0" aria-hidden />
      {offline}
    </div>
  );
}
