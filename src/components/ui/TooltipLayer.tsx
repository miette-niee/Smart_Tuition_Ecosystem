"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

const EDGE = 8;
const OFFSET = 8;

interface ActiveTip {
  element: Element;
  text: string;
  restore: () => void;
}

function borrowTitle(element: Element): ActiveTip | null {
  const title = element.getAttribute("title");
  if (title) {
    element.removeAttribute("title");
    const addedLabel = !element.getAttribute("aria-label") && !element.textContent?.trim();
    if (addedLabel) element.setAttribute("aria-label", title);
    return {
      element,
      text: title,
      restore: () => {
        if (!element.hasAttribute("title")) element.setAttribute("title", title);
        if (addedLabel) element.removeAttribute("aria-label");
      },
    };
  }

  if (element instanceof SVGElement) {
    const titleNode = [...element.children].find((child) => child.tagName.toLowerCase() === "title");
    const text = titleNode?.textContent;
    if (titleNode && text) {
      titleNode.remove();
      return {
        element,
        text,
        restore: () => {
          if (!titleNode.isConnected) element.prepend(titleNode);
        },
      };
    }
  }

  return null;
}

function tooltipTarget(start: EventTarget | null): ActiveTip | null {
  let element = start instanceof Element ? start : null;
  while (element && element !== document.body) {
    const tip = borrowTitle(element);
    if (tip) return tip;
    element = element.parentElement;
  }
  return null;
}

export function TooltipLayer() {
  const [tip, setTip] = useState<ActiveTip | null>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<ActiveTip | null>(null);

  useEffect(() => {
    function activate(next: ActiveTip | null) {
      activeRef.current?.restore();
      activeRef.current = next;
      setTip(next);
    }

    function show(event: Event) {
      const active = activeRef.current;
      if (active && event.target instanceof Node && active.element.contains(event.target)) return;
      activate(tooltipTarget(event.target));
    }

    function hideIfLeft(event: Event) {
      const related = (event as PointerEvent | FocusEvent).relatedTarget;
      const active = activeRef.current;
      if (active && related instanceof Node && active.element.contains(related)) return;
      activate(null);
    }

    function hide() {
      activate(null);
    }

    document.addEventListener("pointerover", show);
    document.addEventListener("pointerout", hideIfLeft);
    document.addEventListener("focusin", show);
    document.addEventListener("focusout", hideIfLeft);
    document.addEventListener("pointerdown", hide);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      activeRef.current?.restore();
      document.removeEventListener("pointerover", show);
      document.removeEventListener("pointerout", hideIfLeft);
      document.removeEventListener("focusin", show);
      document.removeEventListener("focusout", hideIfLeft);
      document.removeEventListener("pointerdown", hide);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, []);

  useLayoutEffect(() => {
    const bubble = bubbleRef.current;
    if (!tip || !bubble) {
      setPosition(null);
      return;
    }
    const anchor = tip.element.getBoundingClientRect();
    const { width, height } = bubble.getBoundingClientRect();
    const above = anchor.top - height - OFFSET;
    const top = above >= EDGE ? above : anchor.bottom + OFFSET;
    const centred = anchor.left + anchor.width / 2 - width / 2;
    const left = Math.min(Math.max(EDGE, centred), window.innerWidth - width - EDGE);
    setPosition({ top, left });
  }, [tip]);

  if (!tip) return null;

  return (
    <div
      ref={bubbleRef}
      role="tooltip"
      className="pointer-events-none fixed z-[100] max-w-xs rounded-md border border-border bg-bg px-2.5 py-1.5 text-xs leading-relaxed whitespace-pre-line text-primary shadow-lg"
      style={position ? { top: position.top, left: position.left } : { top: -9999, left: -9999 }}
    >
      {tip.text}
    </div>
  );
}
