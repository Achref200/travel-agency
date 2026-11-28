"use client";

import { Toaster as Sonner } from "sonner";

/**
 * Toasts never sit on the app bar (bell and profile menu are top-right) and
 * never cover the public WhatsApp button (bottom-right).
 */
export function Toaster({ position = "bottom-right" }: { position?: "bottom-right" | "bottom-center" }) {
  return (
    <Sonner
      position={position}
      closeButton
      toastOptions={{
        classNames: {
          toast: "!rounded-md !border !border-line !bg-surface !text-ink !shadow-card",
          description: "!text-muted",
          error: "!border-danger/30",
          success: "!border-success/30",
        },
      }}
    />
  );
}
