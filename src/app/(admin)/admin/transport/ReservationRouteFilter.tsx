"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/Select";

export function ReservationRouteFilter({ routes }: { routes: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const route = searchParams.get("route") ?? "";

  return (
    <div className="w-40">
      <Select
        label="Route"
        value={route}
        options={routes.map((name) => ({ value: name, label: name }))}
        placeholder="All Routes"
        onChange={(event) => {
          const params = new URLSearchParams(searchParams.toString());
          if (event.target.value) params.set("route", event.target.value);
          else params.delete("route");
          router.push(`${pathname}?${params.toString()}`, { scroll: false });
        }}
      />
    </div>
  );
}
