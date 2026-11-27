"use client";

import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="top-right"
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
