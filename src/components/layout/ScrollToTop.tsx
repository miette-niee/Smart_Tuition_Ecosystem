"use client";

import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { cn } from "@/lib/cn";

export const APP_SCROLL_ID = "app-scroll";

function appScroller(): HTMLElement | null {
  return document.getElementById(APP_SCROLL_ID);
}

function scrolledPastFirstScreen(scroller: HTMLElement) {
  return scroller.scrollTop > scroller.clientHeight;
}

export function ScrollToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const scroller = appScroller();
    if (!scroller) return;
    let frame = 0;
    function update() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setVisible(scrolledPastFirstScreen(scroller!)));
    }
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      scroller.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  function scrollUp() {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    appScroller()?.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }

  return (
    <button
      type="button"
      onClick={scrollUp}
      aria-label="Back to top"
      title="Back to top"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      className={cn(
        "fixed right-4 bottom-[calc(1rem+var(--tabbar-h,0px)+var(--fab-stack,0px))] z-40 flex h-11 w-11 items-center justify-center rounded-full border border-border bg-bg/90 text-primary shadow-md backdrop-blur transition-[opacity,transform] duration-200 hover:bg-surface active:scale-95 motion-reduce:transition-none md:right-6 md:bottom-[calc(1.5rem+var(--fab-stack,0px))]",
        visible ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-3 opacity-0",
      )}
    >
      <ArrowUp className="h-5 w-5" aria-hidden />
    </button>
  );
}
