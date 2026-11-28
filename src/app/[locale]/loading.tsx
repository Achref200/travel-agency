import { Skeleton } from "@/components/app/states";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="shell py-12 md:py-16">
      <Skeleton className="h-12 w-3/4 max-w-2xl" />
      <Skeleton className="mt-4 h-5 w-full max-w-xl" />
      <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i}>
            <Skeleton className="aspect-[4/3] w-full rounded-md" />
            <Skeleton className="mt-3 h-4 w-2/3" />
            <Skeleton className="mt-2 h-4 w-1/3" />
          </div>
        ))}
      </div>
    </div>
  );
}
