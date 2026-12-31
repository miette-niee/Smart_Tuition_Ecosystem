import {
  CardListSkeleton,
  Skeleton,
  StatGridSkeleton,
} from "@/components/ui/Skeleton";

export function PageSkeleton({
  stats = true,
  lists = 2,
}: {
  stats?: boolean;
  lists?: number;
}) {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>

      <div>
        <Skeleton className="h-7 w-48" />
        <Skeleton className="mt-2 h-4 w-72" />
      </div>

      {stats && <StatGridSkeleton />}

      {Array.from({ length: lists }).map((_, index) => (
        <div key={index} className="rounded-lg border border-border">
          <div className="rounded-t-lg border-b border-border bg-header px-4 py-3">
            <Skeleton className="h-4 w-40" />
          </div>
          <div className="p-4">
            <CardListSkeleton />
          </div>
        </div>
      ))}
    </div>
  );
}
