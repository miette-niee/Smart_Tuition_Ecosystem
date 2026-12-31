"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { ArrowRight, Clock, DoorOpen, GraduationCap, GripVertical } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { MetaItem } from "@/components/ui/MetaItem";
import { ActionButton } from "@/components/feature/ActionForm";
import { SubjectBackdrop, subjectTintStyle } from "@/components/feature/SubjectPattern";
import { useToast } from "@/components/ui/Toast";
import { reorderTutorClasses, unarchiveCourseOffering } from "@/services/actions/timetable";
import { cn } from "@/lib/cn";
import { DAY_NAMES, courseOfferingDisplayName, formatTimeRange } from "@/lib/format";

export type TutorClassCard = {
  id: string;
  name: string | null;
  subjectName: string;
  gradeLevel: string;
  dayOfWeek: number;
  startTime: number;
  endTime: number;
  room: string | null;
  enrolled: number;
  capacity: number;
};

function fillToneClass(enrolled: number, capacity: number): string {
  if (capacity === 0) return "text-secondary";
  const percent = (enrolled / capacity) * 100;
  if (percent >= 100) return "text-warning";
  if (percent >= 50) return "text-success";
  return "text-error";
}

function ClassCard({
  offering,
  archived,
  dragHandleProps,
  dragOver,
}: {
  offering: TutorClassCard;
  archived: boolean;
  dragHandleProps?: {
    draggable: boolean;
    onDragStart: () => void;
    onDragEnd: () => void;
  };
  dragOver?: boolean;
}) {
  return (
    <div
      style={subjectTintStyle(offering.subjectName)}
      className={cn(
        "group relative flex h-full flex-col gap-3 overflow-hidden rounded-lg border bg-bg p-4 transition hover:bg-surface hover:shadow-pop",
        dragOver ? "border-secondary" : "border-border hover:-translate-y-0.5 hover:border-secondary",
      )}
    >
      <SubjectBackdrop subjectName={offering.subjectName} />

      {dragHandleProps && (
        <button
          type="button"
          draggable={dragHandleProps.draggable}
          onDragStart={dragHandleProps.onDragStart}
          onDragEnd={dragHandleProps.onDragEnd}
          aria-label="Drag to reorder"
          className="absolute top-1 right-1 z-10 flex h-11 w-11 cursor-grab items-center justify-center rounded text-secondary active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4" aria-hidden />
        </button>
      )}

      <Link
        href={`/tutor/classes/${offering.id}`}
        draggable={false}
        className="relative flex h-full flex-col gap-3"
      >
        <div className="relative min-w-0 pr-6">
          <p className="truncate text-base font-semibold text-primary">
            {courseOfferingDisplayName(offering.name, offering.subjectName)}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-secondary">
            <span className="inline-flex items-center gap-1.5">
              <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
              {offering.gradeLevel}
            </span>
            {archived && <Badge tone="neutral">Archived</Badge>}
          </p>
        </div>
        <div className="relative flex flex-col gap-1 text-sm text-secondary">
          <MetaItem icon={Clock}>
            {DAY_NAMES[offering.dayOfWeek]}{" "}
            {formatTimeRange(offering.startTime, offering.endTime)}
          </MetaItem>
          {offering.room && <MetaItem icon={DoorOpen}>{offering.room}</MetaItem>}
        </div>
        <div className="relative mt-auto flex items-center justify-between gap-3 border-t border-secondary/40 pt-3">
          <span
            className={cn(
              "text-xs font-medium",
              fillToneClass(offering.enrolled, offering.capacity),
            )}
          >
            {offering.enrolled}/{offering.capacity} students
          </span>
          {!archived && (
            <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
              Open
              <ArrowRight
                className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </span>
          )}
        </div>
      </Link>

      {archived && (
        <div className="relative -mt-1">
          <ActionButton
            action={unarchiveCourseOffering}
            fields={{ id: offering.id }}
            label="Restore"
            variant="secondary"
            size="sm"
            className="w-full"
            confirm={`Put ${courseOfferingDisplayName(offering.name, offering.subjectName)} back on your live timetable?`}
          />
        </div>
      )}
    </div>
  );
}

export function TutorClassesGrid({
  offerings,
  archived,
  reorderable,
}: {
  offerings: TutorClassCard[];
  archived: boolean;
  reorderable: boolean;
}) {
  const [order, setOrder] = useState(offerings);
  const [state, formAction, pending] = useActionState(reorderTutorClasses, null);
  const toast = useToast();
  const draggedIndex = useRef<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const pendingSaveRef = useRef(false);

  useEffect(() => {
    if (!state) return;
    toast(state.ok ? (state.message ?? "Saved.") : state.error, state.ok ? "success" : "error");
  }, [state, toast]);

  useEffect(() => {
    if (pendingSaveRef.current) {
      pendingSaveRef.current = false;
      formRef.current?.requestSubmit();
    }
  }, [order]);

  function reorder(from: number, to: number) {
    if (from === to) return;
    setOrder((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    pendingSaveRef.current = true;
  }

  if (!reorderable) {
    return (
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {offerings.map((offering) => (
          <li key={offering.id}>
            <ClassCard offering={offering} archived={archived} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-3">
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {order.map((offering, index) => (
          <li key={offering.id}>
            <input type="hidden" name="id" value={offering.id} />
            <div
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
            >
              <ClassCard
                offering={offering}
                archived={archived}
                dragOver={overIndex === index}
                dragHandleProps={{
                  draggable: true,
                  onDragStart: () => {
                    draggedIndex.current = index;
                  },
                  onDragEnd: () => {
                    draggedIndex.current = null;
                    setOverIndex(null);
                  },
                }}
              />
            </div>
          </li>
        ))}
      </ul>
      {pending && (
        <p className="self-end text-xs text-secondary">Saving order…</p>
      )}
    </form>
  );
}
