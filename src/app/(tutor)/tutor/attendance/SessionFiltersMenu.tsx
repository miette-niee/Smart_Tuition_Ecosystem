"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FilterButton } from "@/components/ui/FilterButton";
import { Modal } from "@/components/ui/Modal";
import { Select, type SelectOption } from "@/components/ui/Select";

export interface SessionFilterDef {
  key: string;
  label: string;
  placeholder: string;
  options: SelectOption[];
}

export function SessionFiltersMenu({ filters }: { filters: SessionFilterDef[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);

  const activeCount = filters.filter((filter) => searchParams.get(filter.key)).length;

  return (
    <>
      <FilterButton onClick={() => setOpen(true)} activeCount={activeCount} />

      <Modal open={open} onClose={() => setOpen(false)} title="Filter Sessions">
        <div className="flex flex-col gap-4">
          {filters.map((filter) => (
            <Select
              key={filter.key}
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
          ))}
        </div>
      </Modal>
    </>
  );
}
