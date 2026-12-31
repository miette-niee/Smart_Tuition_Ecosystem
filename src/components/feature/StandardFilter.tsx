"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Select, type SelectOption } from "@/components/ui/Select";

export function StandardFilter({
  standard,
  options,
  basePath,
}: {
  standard: string;
  options: SelectOption[];
  basePath: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  return (
    <div className="w-40">
      <Select
        label="Standard"
        value={standard}
        placeholder="All Standards"
        options={options}
        onChange={(event) => {
          const params = new URLSearchParams(searchParams.toString());
          if (event.target.value) params.set("standard", event.target.value);
          else params.delete("standard");
          router.push(`${basePath}?${params.toString()}`, { scroll: false });
        }}
      />
    </div>
  );
}
