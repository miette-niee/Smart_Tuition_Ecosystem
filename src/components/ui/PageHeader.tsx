import { cn } from "@/lib/cn";
import { InfoHint } from "./InfoHint";

const PINNED_CLASSES =
  "sticky top-0 z-20 -mx-4 -mt-6 bg-page bg-(image:--page-glow) bg-fixed px-4 pt-6 pb-2 md:-mx-5 md:px-5";

export function PageHeader({
  back,
  title,
  description,
  action,
  pinned = true,
  className,
}: {
  back?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  pinned?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex shrink-0 flex-col gap-4",
        pinned && PINNED_CLASSES,
        className,
      )}
    >
      {back && <div>{back}</div>}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-center gap-1.5">
          <h1 className="text-xl text-primary sm:text-2xl">{title}</h1>
          {description &&
            (typeof description === "string" ? (
              <InfoHint label={`About ${title}`} text={description} />
            ) : null)}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </div>
  );
}
