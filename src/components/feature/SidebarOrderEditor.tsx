"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { GripVertical, Check } from "lucide-react";
import { updateSidebarOrder } from "@/services/actions/settings";
import { useToast } from "@/components/ui/Toast";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";

export type SidebarOrderItem = { href: string; label: string };

export function SidebarOrderEditor({ items }: { items: SidebarOrderItem[] }) {
  const [order, setOrder] = useState(items);
  const [state, formAction, pending] = useActionState(updateSidebarOrder, null);
  const toast = useToast();
  const draggedIndex = useRef<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const dirty = order.some((item, index) => item.href !== items[index]?.href);

  useEffect(() => {
    if (!state) return;
    if (state.ok) toast(state.message ?? "Saved.", "success");
    else toast(state.error, "error");
  }, [state, toast]);

  function reorder(from: number, to: number) {
    if (from === to) return;
    setOrder((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <ul className="flex flex-col gap-1">
        {order.map((item, index) => (
          <li key={item.href}>
            <input type="hidden" name="href" value={item.href} />
            <div
              draggable
              onDragStart={() => {
                draggedIndex.current = index;
              }}
              onDragOver={(event) => {
                event.preventDefault();
                setOverIndex(index);
              }}
              onDrop={(event) => {
                event.preventDefault();
                if (draggedIndex.current !== null) reorder(draggedIndex.current, index);
                draggedIndex.current = null;
                setOverIndex(null);
              }}
              onDragEnd={() => {
                draggedIndex.current = null;
                setOverIndex(null);
              }}
              className={cn(
                "flex cursor-grab items-center gap-3 rounded-lg border px-3 py-2 active:cursor-grabbing",
                overIndex === index ? "border-secondary bg-surface" : "border-border",
              )}
            >
              <GripVertical className="h-4 w-4 shrink-0 text-secondary" aria-hidden />
              <span className="flex-1 text-sm text-primary">{item.label}</span>
            </div>
          </li>
        ))}
      </ul>
      <Button type="submit" variant="success" icon={Check} loading={pending} disabled={!dirty} className="w-fit self-end">
        Save Order
      </Button>
    </form>
  );
}
