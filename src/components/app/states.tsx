import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Loading and error states shared by every surface. Skeletons mirror the real
 * layout (header, stat row, table) so the page does not jump when it arrives.
 */
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn("block animate-pulse rounded-sm bg-strong", className)} />;
}

export function PageSkeleton({ stats = false, rows = 6 }: { stats?: boolean; rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="mx-auto max-w-6xl">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="mt-3 h-4 w-96 max-w-full" />
      {stats && (
        <div className="mt-8 grid gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-20 rounded-md" />
          ))}
        </div>
      )}
      <div className="mt-8 rounded-md border border-line">
        <div className="border-b border-line-soft p-4">
          <Skeleton className="h-9 w-72 max-w-full" />
        </div>
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-6 border-b border-line-soft px-4 py-4 last:border-0">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="hidden h-4 w-24 sm:block" />
            <Skeleton className="h-4 w-16" />
          </div>
        ))}
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export function ErrorState({ title, body, action, reference }: { title: string; body: string; action?: ReactNode; reference?: string }) {
  return (
    <div role="alert" className="mx-auto max-w-lg py-20 text-center">
      <h1 className="text-2xl font-bold text-ink">{title}</h1>
      <p className="mt-2 text-body">{body}</p>
      {action && <div className="mt-6 flex justify-center gap-2">{action}</div>}
      {reference && <p className="mt-6 text-xs text-muted">Reference {reference}</p>}
    </div>
  );
}
