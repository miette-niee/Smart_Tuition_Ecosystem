import { Loader2, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { iconMotion } from "./iconMotion";

type Variant =
  | "primary"
  | "secondary"
  | "ghost"
  | "ghostDanger"
  | "destructive"
  | "success"
  | "danger";
type Size = "sm" | "md";

const RAISED = "enabled:hover:-translate-y-0.5 enabled:hover:shadow-pop";

const VARIANTS: Record<Variant, string> = {
  primary:
    `${RAISED} bg-action text-action-text border border-action enabled:hover:border-action-hover enabled:hover:bg-action-hover disabled:opacity-50`,
  secondary:
    `${RAISED} bg-subcard text-primary border border-secondary/30 hover:border-secondary hover:bg-subcard-hover disabled:text-secondary`,
  ghost:
    "bg-transparent text-primary border border-transparent hover:bg-surface disabled:text-secondary",
  ghostDanger:
    "bg-transparent text-secondary border border-transparent hover:bg-error/10 hover:text-error disabled:text-secondary",
  destructive:
    `${RAISED} bg-error-fill text-white border border-error-fill hover:bg-error-fill/90 disabled:opacity-50`,
  success:
    `${RAISED} bg-success-fill text-white border border-success-fill hover:bg-success-fill/90 disabled:opacity-50`,
  danger:
    `${RAISED} bg-error-surface text-error border border-error/30 hover:bg-error/10 disabled:text-error/50 disabled:border-error/15`,
};

const SIZES: Record<Size, string> = {
  md: "h-11 min-w-28 px-4 text-sm",
  sm: "h-11 min-w-20 px-3 text-sm md:h-9",
};

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: LucideIcon;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  icon: Icon,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={cn(
        "ui-btn inline-flex items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition disabled:cursor-not-allowed",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden />
      ) : Icon ? (
        <Icon className="h-4 w-4 shrink-0" data-motion={iconMotion(Icon)} aria-hidden />
      ) : null}
      {children}
    </button>
  );
}
