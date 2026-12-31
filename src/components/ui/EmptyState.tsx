import { createElement } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { emptyStateIcon } from "./emptyStateIcon";

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-3 rounded-lg border border-border bg-surface px-4 py-8 sm:items-center sm:text-center",
        className,
      )}
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-bg text-secondary">
        {createElement(icon ?? emptyStateIcon(title, description), {
          className: "h-5 w-5",
          "aria-hidden": true,
        })}
      </span>
      <div>
        <p className="text-sm font-medium text-primary">{title}</p>
        {description && (
          <p className="mt-1 max-w-prose text-sm text-secondary">
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

export function ErrorState({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-3 rounded-lg border border-error/25 bg-error-surface px-4 py-6",
        className,
      )}
    >
      <div>
        <p className="text-sm font-medium text-error">{title}</p>
        <p className="mt-1 text-sm text-primary">{description}</p>
      </div>
      {action}
    </div>
  );
}
