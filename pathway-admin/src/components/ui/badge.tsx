import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 text-[12px] font-medium whitespace-nowrap tabular-nums",
  {
    variants: {
      variant: {
        default:
          "border-[var(--ds-border)] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)]",
        secondary:
          "border-[var(--ds-border)] bg-[var(--ds-bg)] text-[var(--ds-text-secondary)]",
        success:
          "border-[var(--ds-border)] bg-[var(--ds-success-subtle)] text-[var(--ds-success)]",
        warning:
          "border-[var(--ds-border)] bg-[var(--ds-warning-subtle)] text-[var(--ds-warning)]",
        destructive:
          "border-[var(--ds-border)] bg-[var(--ds-danger-subtle)] text-[var(--ds-danger)]",
        outline:
          "border-[var(--ds-border)] bg-[var(--ds-surface)] text-[var(--ds-text)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
