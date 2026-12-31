"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/Select";

export interface SectionFilterDef {
  key: string;
  label: string;
  placeholder: string;
  options: { value: string; label: string }[];
}

export function SectionFilters({ filters }: { filters: SectionFilterDef[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return (
    <div className="flex flex-wrap gap-3">
      {filters.map((filter) => (
        <div key={filter.key} className="w-40">
          <Select
            label={filter.label}
            value={searchParams.get(filter.key) ?? ""}
            options={filter.options}
            placeholder={filter.placeholder}
            onChange={(event) => {
              const params = new URLSearchParams(searchParams.toString());
              if (event.target.value) params.set(filter.key, event.target.value);
              else params.delete(filter.key);
              router.push(`${pathname}?${params.toString()}`, { scroll: false });
            }}
          />
        </div>
      ))}
    </div>
  );
}
