import { TriangleAlert } from "lucide-react";

export function MaintenanceBanner({ message }: { message: string }) {
  const durationSeconds = Math.max(12, message.length / 6);

  return (
    <div className="flex items-center gap-2 overflow-hidden border-b border-warning/25 bg-warning-surface px-4 py-2 text-sm text-warning md:px-5">
      <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden />
      <div className="flex-1 overflow-hidden">
        <div
          className="flex w-max animate-marquee whitespace-nowrap"
          style={{ "--marquee-duration": `${durationSeconds}s` } as React.CSSProperties}
        >
          <span className="pr-16">{message}</span>
          <span className="pr-16" aria-hidden="true">
            {message}
          </span>
        </div>
      </div>
    </div>
  );
}
