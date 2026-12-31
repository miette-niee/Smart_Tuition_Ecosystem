"use client";

import { useEffect } from "react";

export function useScrollToHighlight(highlightId: string | undefined) {
  useEffect(() => {
    if (!highlightId) return;
    document.getElementById(`row-${highlightId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlightId]);
}
