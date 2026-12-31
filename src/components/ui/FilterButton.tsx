"use client";

import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function FilterButton({
  onClick,
  activeCount = 0,
}: {
  onClick: () => void;
  activeCount?: number;
}) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      icon={SlidersHorizontal}
      onClick={onClick}
    >
      Filters
      {activeCount > 0 ? ` (${activeCount})` : ""}
    </Button>
  );
}
