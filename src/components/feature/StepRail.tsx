import Link from "next/link";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

export const STEP_LAYOUT_CLASSES = "flex flex-col gap-6 lg:min-h-0 lg:flex-1 lg:shrink lg:flex-row lg:contain-size";
export const STEP_NAV_CLASSES = "lg:w-64 lg:shrink-0 lg:self-start";
export const STEP_PANEL_CLASSES = "min-w-0 flex-1 lg:flex lg:min-h-0 lg:flex-col";
export const STEP_CARD_CLASSES = "lg:flex lg:min-h-0 lg:flex-col";
export const STEP_CARD_BODY_CLASSES = "lg:min-h-0 lg:flex-1 lg:overflow-y-auto";

export interface RailStep {
  id: string;
  title: string;
  href?: string | null;
  onSelect?: () => void;
  status: "done" | "active" | "locked";
}

export function StepRail({
  steps,
  label = "Form steps",
}: {
  steps: RailStep[];
  label?: string;
}) {
  return (
    <nav aria-label={label} className={STEP_NAV_CLASSES}>
      <ol className="flex gap-2 overflow-x-auto lg:flex-col lg:overflow-visible">
        {steps.map((step, index) => {
          const rowClasses = cn(
            "flex w-full min-h-11 items-center gap-3 rounded-lg border px-3 py-2 text-left transition",
            step.status === "active"
              ? "border-secondary bg-surface"
              : "border-transparent",
            (step.href || step.onSelect) && step.status !== "active" && "hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop",
            !step.href && !step.onSelect && "cursor-not-allowed opacity-60",
          );

          const body = (
            <>
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium",
                  step.status === "done"
                    ? "border-success bg-success text-on-fill"
                    : step.status === "active"
                      ? "border-secondary text-primary"
                      : "border-border text-secondary",
                )}
              >
                {step.status === "done" ? (
                  <Check className="h-3.5 w-3.5" aria-hidden />
                ) : (
                  index + 1
                )}
              </span>
              <span
                className={cn(
                  "min-w-0 truncate text-sm",
                  step.status === "active"
                    ? "font-medium text-primary"
                    : step.status === "locked"
                      ? "text-secondary"
                      : "text-primary",
                )}
              >
                {step.title}
              </span>
            </>
          );

          return (
            <li key={step.id} className="min-w-0 flex-1 lg:flex-none">
              {step.href ? (
                <Link
                  href={step.href}
                  aria-current={step.status === "active" ? "step" : undefined}
                  className={rowClasses}
                  scroll={false}
                >
                  {body}
                </Link>
              ) : step.onSelect ? (
                <button
                  type="button"
                  onClick={step.onSelect}
                  aria-current={step.status === "active" ? "step" : undefined}
                  className={rowClasses}
                >
                  {body}
                </button>
              ) : (
                <div aria-disabled="true" className={rowClasses}>
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
