import { Check } from "lucide-react";
import { cn } from "@/lib/cn";

const STEPS = ["Out to Pickup", "Picked Up", "In Transit", "Dropped Off"] as const;

export function TransportStepper({ stage }: { stage: 0 | 1 | 2 }) {
  const activeIndex = stage === 0 ? 0 : stage === 1 ? 2 : 3;

  return (
    <ol className="flex items-center">
      {STEPS.map((step, index) => {
        const done = index < activeIndex || (stage === 2 && index === activeIndex);
        const current = index === activeIndex && !(stage === 2 && index === activeIndex);
        return (
          <li key={step} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1.5">
              <span
                className={cn(
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-medium",
                  done
                    ? "border-success bg-success text-on-fill"
                    : current
                      ? "border-yellow-300 bg-yellow-300 text-yellow-800"
                      : "border-border text-secondary",
                )}
              >
                {done ? <Check className="h-3.5 w-3.5" aria-hidden /> : index + 1}
              </span>
              <span
                className={cn(
                  "w-20 text-center text-[11px] leading-tight",
                  done || current ? "text-primary" : "text-secondary",
                )}
              >
                {step}
              </span>
            </div>
            {index < STEPS.length - 1 && (
              <div
                className={cn(
                  "-mt-4 h-0.5 flex-1",
                  index < activeIndex ? "bg-success" : "bg-border",
                )}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
