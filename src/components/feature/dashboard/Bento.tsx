import { cn } from "@/lib/cn";

export type BentoSpan = "third" | "half" | "twoThirds" | "full";

const POP =
  "sm:transition sm:duration-200 sm:hover:-translate-y-1 sm:*:transition-[border-color,box-shadow] sm:*:duration-200 sm:hover:*:border-secondary sm:hover:*:shadow-lg";

const SPAN: Record<BentoSpan, string> = {
  third: "lg:col-span-2",
  half: "lg:col-span-3",
  twoThirds: "md:col-span-2 lg:col-span-4",
  full: "md:col-span-2 lg:col-span-6",
};

export function Bento({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-flow-row-dense gap-6 md:grid-cols-2 lg:grid-cols-6">{children}</div>;
}

export function BentoItem({
  span,
  tall = false,
  fit = false,
  children,
}: {
  span: BentoSpan;
  tall?: boolean;
  fit?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("min-w-0", POP, fit ? "self-start" : "*:h-full", SPAN[span], tall && "md:row-span-2")}>
      {children}
    </div>
  );
}
