import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-[5px] border px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap leading-none",
  {
    variants: {
      variant: {
        default: "border-border bg-surface-muted text-muted-foreground",
        accent: "border-accent/25 bg-accent-soft text-accent-foreground",
        danger: "border-danger/25 bg-danger-soft text-danger",
        warning: "border-warning/25 bg-warning-soft text-warning",
        info: "border-border bg-surface-muted text-foreground/80",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
