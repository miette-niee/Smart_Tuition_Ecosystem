"use client";

import { useLayoutEffect, useState } from "react";

const GAP = 4;
const VIEWPORT_MARGIN = 8;

export interface FloatingPosition {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
}

function measure(
  anchor: HTMLElement,
  panelHeight: number,
  panelWidth: number | undefined,
  forceUpward: boolean,
): FloatingPosition {
  const rect = anchor.getBoundingClientRect();
  const spaceBelow = window.innerHeight - rect.bottom - GAP - VIEWPORT_MARGIN;
  const spaceAbove = rect.top - GAP - VIEWPORT_MARGIN;
  const upward = forceUpward || (spaceBelow < panelHeight && spaceAbove > spaceBelow);
  const width = panelWidth ?? rect.width;
  const left = Math.max(
    VIEWPORT_MARGIN,
    Math.min(rect.left, window.innerWidth - width - VIEWPORT_MARGIN),
  );

  return {
    left,
    width,
    maxHeight: Math.min(panelHeight, upward ? spaceAbove : spaceBelow),
    ...(upward
      ? { bottom: window.innerHeight - rect.top + GAP }
      : { top: rect.bottom + GAP }),
  };
}

export function useFloatingPosition(
  anchorRef: React.RefObject<HTMLElement | null>,
  open: boolean,
  { panelHeight, panelWidth, forceUpward = false }: {
    panelHeight: number;
    panelWidth?: number;
    forceUpward?: boolean;
  },
): FloatingPosition | null {
  const [position, setPosition] = useState<FloatingPosition | null>(null);

  useLayoutEffect(() => {
    if (!open) return;
    function place() {
      const anchor = anchorRef.current;
      if (anchor) setPosition(measure(anchor, panelHeight, panelWidth, forceUpward));
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, anchorRef, panelHeight, panelWidth, forceUpward]);

  return open ? position : null;
}

export const FLOATING_LAYER = "fixed z-[60]";
