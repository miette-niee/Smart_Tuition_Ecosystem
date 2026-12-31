import Link from "next/link";
import { ChevronRight, User } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";

export interface WatchItem {
  id: string;
  name: string;
  href: string;
  detail?: string;
  reasons: string[];
}

export function WatchList({
  items,
  total,
  emptyTitle,
  emptyDescription,
}: {
  items: WatchItem[];
  total: number;
  emptyTitle: string;
  emptyDescription: string;
}) {
  if (items.length === 0) return <EmptyState title={emptyTitle} description={emptyDescription} />;

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.id}>
            <Link
              href={item.href}
              className="flex items-center justify-between gap-3 rounded-lg border border-border p-3 transition hover:-translate-y-0.5 hover:border-secondary hover:bg-surface hover:shadow-pop"
            >
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-sm font-medium text-primary">
                  <User className="h-3.5 w-3.5 shrink-0 text-secondary" aria-hidden />
                  <span className="truncate">{item.name}</span>
                </p>
                {item.detail && <p className="mt-0.5 truncate text-xs text-secondary">{item.detail}</p>}
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {item.reasons.map((reason) => (
                    <Badge key={reason} tone="error">
                      {reason}
                    </Badge>
                  ))}
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-secondary" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      {total > items.length && (
        <p className="text-xs text-secondary">
          Showing the {items.length} most urgent of {total}.
        </p>
      )}
    </div>
  );
}
