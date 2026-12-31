"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";

export function SearchBox({ paramKey }: { paramKey: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentQ = searchParams.get(paramKey) ?? "";

  const [term, setTerm] = useState(currentQ);
  const [syncedQ, setSyncedQ] = useState(currentQ);
  if (syncedQ !== currentQ) {
    setSyncedQ(currentQ);
    setTerm(currentQ);
  }

  useEffect(() => {
    if (term === currentQ) return;
    const timer = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (term) params.set(paramKey, term);
      else params.delete(paramKey);
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term]);

  return (
    <div className="flex w-full min-w-0 flex-col gap-1.5 sm:w-80">
      <span className="invisible text-sm font-medium">Search</span>
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-secondary"
          aria-hidden
        />
        <input
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="Search"
          aria-label="Search"
          className="h-11 w-full rounded-lg border border-border bg-field pr-9 pl-9 text-sm text-primary placeholder:text-secondary"
        />
        {term && (
          <button
            type="button"
            onClick={() => setTerm("")}
            aria-label="Clear search"
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-secondary hover:text-error"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}
