import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

type Tone = "neutral" | "warning" | "error";

const TONE_CHIP: Record<Tone, string> = {
  neutral: "bg-surface text-secondary",
  warning: "bg-warning-surface text-warning",
  error: "bg-error-surface text-error",
};

export function FullPageStatus({
  icon: Icon,
  tone = "neutral",
  title,
  description,
  primaryAction,
  secondaryAction,
}: {
  icon: LucideIcon;
  tone?: Tone;
  title: string;
  description: React.ReactNode;
  primaryAction?: React.ReactNode;
  secondaryAction?: React.ReactNode;
}) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
      <span
        className={cn(
          "flex h-14 w-14 items-center justify-center rounded-full",
          TONE_CHIP[tone],
        )}
      >
        <Icon className="h-7 w-7" aria-hidden="true" />
      </span>
      <hgroup className="max-w-md">
        <h1 className="text-xl text-primary sm:text-2xl">{title}</h1>
        <p className="mt-2 text-sm text-secondary">{description}</p>
      </hgroup>
      {(primaryAction || secondaryAction) && (
        <p className="flex flex-wrap items-center justify-center gap-2">
          {primaryAction}
          {secondaryAction}
        </p>
      )}
    </main>
  );
}
