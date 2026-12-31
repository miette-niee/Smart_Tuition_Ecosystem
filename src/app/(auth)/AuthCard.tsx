import { Card } from "@/components/ui/Card";
import { cn } from "@/lib/cn";

export function AuthCard({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className={cn("p-6 shadow-[0_1px_3px_rgba(0,0,0,0.06)]", className)}>
      {children}
    </Card>
  );
}
