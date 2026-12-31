"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/Select";

const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "archived", label: "Archived" },
];

export function ClassesStatusFilter({ status }: { status: "active" | "archived" }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function setStatus(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value && value !== "active") params.set("status", value);
    else params.delete("status");
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }

  return (
    <div className="w-40">
      <Select
        label="Status"
        value={status}
        options={STATUS_OPTIONS}
        onChange={(event) => setStatus(event.target.value)}
      />
    </div>
  );
}
