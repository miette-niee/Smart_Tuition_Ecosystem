"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { ArrowRight, Clock, DoorOpen, GraduationCap, GripVertical, User } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { MetaItem } from "@/components/ui/MetaItem";
import { SubjectBackdrop, subjectTintStyle } from "@/components/feature/SubjectPattern";
import { useToast } from "@/components/ui/Toast";
import { reorderStudentClasses } from "@/services/actions/enrolment";
import { cn } from "@/lib/cn";
import { DAY_NAMES, courseOfferingDisplayName, formatTimeRange } from "@/lib/format";

export type StudentClassCard = {
  courseOfferingId: string;
  name: string | null;
  subjectName: string;
  gradeLevel: string;
  tutorName: string;
  dayOfWeek: number;
  startTime: number;
  endTime: number;
  room: string | null;
  classmateCount: number;
};

function ClassCard({
  c,
  archived,
  dragHandleProps,
  dragOver,
}: {
  c: StudentClassCard;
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
      style={subjectTintStyle(c.subjectName)}
      className={cn(
        "group relative flex h-full flex-col gap-3 overflow-hidden rounded-lg border bg-bg p-4 transition hover:bg-surface hover:shadow-pop",
        dragOver ? "border-secondary" : "border-border hover:-translate-y-0.5 hover:border-secondary",
      )}
    >
      <SubjectBackdrop subjectName={c.subjectName} />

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
        href={`/student/classes/${c.courseOfferingId}`}
        draggable={false}
        className="relative flex h-full flex-col gap-3"
      >
        <div className="relative min-w-0 pr-6">
          <p className="truncate text-base font-semibold text-primary">
            {courseOfferingDisplayName(c.name, c.subjectName)}
          </p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-secondary">
            <span className="inline-flex items-center gap-1.5">
              <GraduationCap className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden />
              {c.gradeLevel}
            </span>
            {archived && <Badge tone="neutral">Archived</Badge>}
          </p>
        </div>
        <div className="relative flex flex-col gap-1 text-sm text-secondary">
          <MetaItem icon={User}>{c.tutorName}</MetaItem>
          <MetaItem icon={Clock}>
            {DAY_NAMES[c.dayOfWeek]} {formatTimeRange(c.startTime, c.endTime)}
          </MetaItem>
          {c.room && <MetaItem icon={DoorOpen}>{c.room}</MetaItem>}
        </div>
        <div className="relative mt-auto flex items-center justify-between gap-3 border-t border-secondary/40 pt-3">
          <span className="text-xs text-secondary">
            {c.classmateCount} classmate{c.classmateCount === 1 ? "" : "s"}
          </span>
          <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
            Open
            <ArrowRight
              className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </span>
        </div>
      </Link>
    </div>
  );
}

export function StudentClassesGrid({
  classes,
  archived,
  reorderable,
}: {
  classes: StudentClassCard[];
  archived: boolean;
  reorderable: boolean;
}) {
  const [order, setOrder] = useState(classes);
  const [state, formAction, pending] = useActionState(reorderStudentClasses, null);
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
        {classes.map((c) => (
          <li key={c.courseOfferingId}>
            <ClassCard c={c} archived={archived} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-3">
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {order.map((c, index) => (
          <li key={c.courseOfferingId}>
            <input type="hidden" name="courseOfferingId" value={c.courseOfferingId} />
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
                c={c}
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
