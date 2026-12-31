import { Calendar, Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";

export function ApplicationStepper({
  status,
  appliedOn,
}: {
  status: "PENDING" | "APPROVED" | "REJECTED";
  appliedOn: Date;
}) {
  const decided = status !== "PENDING";
  const steps: { key: string; label: React.ReactNode }[] = [
    {
      key: "applied",
      label: (
        <span className="inline-flex items-center gap-1">
          <Calendar className="h-3 w-3 shrink-0" aria-hidden />
          {`Applied on ${formatDate(appliedOn)}`}
        </span>
      ),
    },
    { key: "review", label: decided ? "Reviewed" : "Reviewing" },
    { key: "result", label: "Result" },
  ];

  return (
    <ol className="flex items-center">
      {steps.map((step, index) => {
        const done =
          index === 0 || (index === 1 && decided) || (index === 2 && decided);
        const current = index === 1 && !decided;

        return (
          <li key={step.key} className="flex flex-1 items-center last:flex-none">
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
                  "w-28 text-center text-[11px] leading-tight",
                  done || current ? "text-primary" : "text-secondary",
                )}
              >
                {step.label}
              </span>
            </div>
            {index < steps.length - 1 && (
              <div
                className={cn(
                  "-mt-4 h-0.5 flex-1",
                  index === 0 ? "bg-success" : index === 1 && decided ? "bg-success" : "bg-border",
                )}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}
