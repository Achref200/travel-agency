"use client";

import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="top-right"
      closeButton
      toastOptions={{
        classNames: {
          toast: "!rounded-xl !border !border-line !bg-surface !text-ink !shadow-[0_12px_32px_-12px_rgba(11,29,58,0.25)]",
          description: "!text-muted",
          error: "!border-danger/30",
          success: "!border-success/30",
        },
      }}
    />
  );
}
