import { cn } from "@/lib/cn";

export function FilterBar({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-wrap items-end gap-3 px-4 pt-6 pb-4", className)}>
      {children}
    </div>
  );
}
