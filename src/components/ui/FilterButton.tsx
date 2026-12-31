"use client";

import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function FilterButton({
  onClick,
  activeCount = 0,
  label = "Filters",
  ariaLabel,
  expanded,
}: {
  onClick: () => void;
  activeCount?: number;
  label?: string;
  ariaLabel?: string;
  expanded?: boolean;
}) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      icon={SlidersHorizontal}
      onClick={onClick}
      aria-label={ariaLabel}
      aria-expanded={expanded}
    >
      {label}
      {activeCount > 0 ? ` (${activeCount})` : ""}
    </Button>
  );
}
