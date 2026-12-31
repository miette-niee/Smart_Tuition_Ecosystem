"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CircleAlert,
  Clock,
  DoorOpen,
  GraduationCap,
  School,
  Tag,
  UserRound,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { formatDateLong } from "@/lib/format";
import { KIND_DOT, KIND_LABEL, eventWhen } from "@/components/feature/calendarKinds";
import type {
  CalendarEvent,
  CalendarEventKind,
  EventDetailKind,
} from "@/services/queries/calendar";

const EDGE = 8;
const GAP = 8;
const HIDE_DELAY_MS = 150;

const DETAIL_ICON: Record<EventDetailKind, LucideIcon> = {
  class: School,
  subject: BookOpen,
  level: GraduationCap,
  tutor: UserRound,
  room: DoorOpen,
  students: Users,
  status: CircleAlert,
  student: UserRound,
  amount: Wallet,
  type: Tag,
};

const OPEN_LABEL: Partial<Record<CalendarEventKind, string>> = {
  CLASS: "Open class",
  HOMEWORK: "Open homework",
  QUIZ: "Open quiz",
  INVOICE: "Open invoice",
};

interface Point {
  x: number;
  y: number;
}

interface Peek {
  event: CalendarEvent;
  anchor: HTMLElement;
  point: Point;
  pinned: boolean;
}

interface PeekControls {
  activeId: string | null;
  pinnedId: string | null;
  show: (event: CalendarEvent, anchor: HTMLElement, point: Point) => void;
  togglePin: (event: CalendarEvent, anchor: HTMLElement, point: Point) => void;
  scheduleHide: () => void;
}

const PeekContext = createContext<PeekControls | null>(null);

function usePeek(): PeekControls {
  const controls = useContext(PeekContext);
  if (!controls) throw new Error("EventTrigger must sit inside EventPeekProvider");
  return controls;
}

export function EventPeekProvider({ children }: { children: React.ReactNode }) {
  const [peek, setPeek] = useState<Peek | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelHide = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = null;
  }, []);

  const close = useCallback(() => {
    cancelHide();
    setPeek(null);
  }, [cancelHide]);

  const controls = useMemo<PeekControls>(
    () => ({
      activeId: peek?.event.id ?? null,
      pinnedId: peek?.pinned ? peek.event.id : null,
      show: (event, anchor, point) => {
        cancelHide();
        setPeek((current) =>
          current?.pinned || current?.event.id === event.id
            ? current
            : { event, anchor, point, pinned: false },
        );
      },
      togglePin: (event, anchor, point) => {
        cancelHide();
        setPeek((current) => {
          if (current?.event.id !== event.id) return { event, anchor, point, pinned: true };
          return current.pinned ? null : { ...current, pinned: true };
        });
      },
      scheduleHide: () => {
        cancelHide();
        hideTimer.current = setTimeout(() => {
          setPeek((current) => (current?.pinned ? current : null));
        }, HIDE_DELAY_MS);
      },
    }),
    [peek, cancelHide],
  );

  useEffect(() => cancelHide, [cancelHide]);

  return (
    <PeekContext.Provider value={controls}>
      {children}
      {peek && (
        <PeekCard
          peek={peek}
          onClose={close}
          onPointerEnter={cancelHide}
          onPointerLeave={controls.scheduleHide}
        />
      )}
    </PeekContext.Provider>
  );
}

export function EventTrigger({
  event,
  className,
  children,
}: {
  event: CalendarEvent;
  className?: string;
  children: React.ReactNode;
}) {
  const { pinnedId, show, togglePin, scheduleHide } = usePeek();
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-expanded={pinnedId === event.id}
      onPointerEnter={(pointer) =>
        pointer.pointerType === "mouse" &&
        show(event, pointer.currentTarget, { x: pointer.clientX, y: pointer.clientY })
      }
      onPointerLeave={scheduleHide}
      onFocus={(focus) => show(event, focus.currentTarget, belowStart(focus.currentTarget))}
      onBlur={scheduleHide}
      onClick={(click) =>
        togglePin(
          event,
          click.currentTarget,
          click.detail === 0
            ? belowStart(click.currentTarget)
            : { x: click.clientX, y: click.clientY },
        )
      }
      className={cn("block w-full min-w-0 cursor-pointer text-left", className)}
    >
      {children}
    </button>
  );
}

function belowStart(element: HTMLElement): Point {
  const rect = element.getBoundingClientRect();
  return { x: rect.left, y: rect.bottom };
}

function besidePoint(point: number, size: number, limit: number): number {
  const after = point + GAP;
  const preferred = after + size <= limit - EDGE ? after : point - GAP - size;
  return Math.min(Math.max(EDGE, preferred), limit - size - EDGE);
}

function placeAt(point: Point, card: DOMRect): { top: number; left: number } {
  return {
    left: besidePoint(point.x, card.width, window.innerWidth),
    top: besidePoint(point.y, card.height, window.innerHeight),
  };
}

function PeekCard({
  peek,
  onClose,
  onPointerEnter,
  onPointerLeave,
}: {
  peek: Peek;
  onClose: () => void;
  onPointerEnter: () => void;
  onPointerLeave: () => void;
}) {
  const { event, anchor, point, pinned } = peek;
  const cardRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{
    top: number;
    left: number;
  } | null>(null);

  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    setPosition(placeAt(point, card.getBoundingClientRect()));
  }, [point]);

  useEffect(() => {
    function closeOnEscape(key: KeyboardEvent) {
      if (key.key === "Escape") onClose();
    }
    function closeOnOutsidePress(pointer: PointerEvent) {
      const target = pointer.target as Node;
      if (!cardRef.current?.contains(target) && !anchor.contains(target)) onClose();
    }
    function closeOnOutsideScroll(scroll: Event) {
      if (!cardRef.current?.contains(scroll.target as Node)) onClose();
    }
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("pointerdown", closeOnOutsidePress);
    window.addEventListener("scroll", closeOnOutsideScroll, true);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("pointerdown", closeOnOutsidePress);
      window.removeEventListener("scroll", closeOnOutsideScroll, true);
      window.removeEventListener("resize", onClose);
    };
  }, [anchor, onClose]);

  return (
    <div
      ref={cardRef}
      role="dialog"
      aria-label={event.title}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      className="fixed z-[90] w-80 max-w-[calc(100vw-1rem)] rounded-lg border border-border bg-bg p-4 shadow-lg"
      style={position ?? { top: -9999, left: -9999 }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs leading-none font-medium text-secondary">
            <span
              className={cn("h-2 w-2 shrink-0 rounded-full", KIND_DOT[event.kind])}
              aria-hidden
            />
            {KIND_LABEL[event.kind]}
          </p>
          <h3
            className={cn(
              "mt-1 text-base font-semibold text-primary",
              event.cancelled && "text-secondary line-through",
            )}
          >
            {event.title}
          </h3>
        </div>
        {pinned && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="-m-1 rounded-md p-1 text-secondary hover:bg-surface hover:text-primary"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>

      <dl className="mt-3 flex flex-col gap-2 border-t border-border pt-3 text-sm">
        <DetailRow icon={CalendarDays} label="Date">
          {formatDateLong(new Date(`${event.date}T00:00:00.000Z`))}
        </DetailRow>
        <DetailRow icon={Clock} label="Time">
          {eventWhen(event)}
        </DetailRow>
        {event.details
          ?.filter((detail) => !(detail.kind === "subject" && detail.value === event.title))
          .map((detail) => (
            <DetailRow key={detail.kind} icon={DETAIL_ICON[detail.kind]} label={detail.label}>
              {detail.value}
            </DetailRow>
          ))}
      </dl>

      {event.href && (
        <Link
          href={event.href}
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
        >
          {OPEN_LABEL[event.kind] ?? "Open"}
          <ArrowUpRight className="h-4 w-4" aria-hidden />
        </Link>
      )}
    </div>
  );
}

function DetailRow({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[1.25rem_5rem_minmax(0,1fr)] items-start gap-2">
      <Icon className="mt-0.5 h-4 w-4 text-secondary" aria-hidden />
      <dt className="text-secondary">{label}</dt>
      <dd className="text-primary">{children}</dd>
    </div>
  );
}
