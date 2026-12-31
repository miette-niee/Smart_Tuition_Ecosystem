"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, List } from "lucide-react";
import { SegmentedToggle } from "@/components/ui/SegmentedToggle";

export function ViewToggle({ view }: { view: "list" | "calendar" }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function switchTo(next: "list" | "calendar") {
    const params = new URLSearchParams(searchParams.toString());
    if (next === "calendar") params.set("view", "calendar");
    else params.delete("view");
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }

  return (
    <SegmentedToggle
      value={view}
      onChange={switchTo}
      ariaLabel="View"
      size="sm"
      options={[
        { value: "list", label: "List", icon: List },
        { value: "calendar", label: "Calendar", icon: CalendarDays },
      ]}
    />
  );
}
