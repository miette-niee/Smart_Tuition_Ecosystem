"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";

export function FilteredEmptyState({
  filterKeys,
  emptyTitle,
  emptyDescription,
}: {
  filterKeys: string[];
  emptyTitle: string;
  emptyDescription?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const hasQuery = filterKeys.some((key) => searchParams.get(key));

  if (!hasQuery) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <EmptyState
      title="Nothing Matches Those Filters"
      description="Try a different search term, or clear the filters."
      action={
        <Button
          variant="secondary"
          onClick={() => {
            const params = new URLSearchParams(searchParams.toString());
            for (const key of filterKeys) params.delete(key);
            router.push(`${pathname}?${params.toString()}`, { scroll: false });
          }}
        >
          Clear filters
        </Button>
      }
    />
  );
}
