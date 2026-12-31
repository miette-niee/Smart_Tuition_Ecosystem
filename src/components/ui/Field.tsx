import { cn } from "@/lib/cn";
import { InfoHint } from "./InfoHint";

export function Field({
  label,
  htmlFor,
  error,
  hint,
  required,
  hideRequiredMark,
  className,
  children,
}: {
  label?: React.ReactNode;
  htmlFor?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  hideRequiredMark?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && (
        <span className="flex items-center gap-1.5">
          <label htmlFor={htmlFor} className="text-sm font-medium text-primary">
            {label}
            {required && !hideRequiredMark && <span className="text-error"> *</span>}
          </label>
          {hint && (
            <InfoHint label={typeof label === "string" ? label : "More info"} text={hint} />
          )}
        </span>
      )}
      {children}
      {error && <p className="text-xs text-error">{error}</p>}
    </div>
  );
}

export const controlClasses =
  "ui-field h-11 w-full rounded-lg border border-border bg-field px-3 text-sm text-primary disabled:bg-header disabled:text-secondary";

export const controlErrorClasses = "border-error";

export const readOnlyClasses = "bg-header text-secondary cursor-not-allowed";
