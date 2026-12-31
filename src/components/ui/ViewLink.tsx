import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function ViewLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-0.5 text-sm font-medium text-primary sm:hidden"
    >
      {children}
      <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
    </Link>
  );
}
