"use client"

import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"

const pwButtonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[9999px] text-[14px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pw-ink)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--pw-surface)] disabled:pointer-events-none disabled:opacity-50 select-none cursor-pointer",
  {
    variants: {
      variant: {
        /** Primary Orange Accent — strictly uses near-black #1C1B17 text */
        primary:
          "bg-[var(--pw-orange)] text-[var(--pw-orange-ink)] border border-[var(--pw-orange)] hover:bg-[var(--pw-orange-hover)] hover:border-[var(--pw-orange-hover)] shadow-[var(--pw-shadow-card)]",
        /** Near-black high-contrast primary alternative */
        dark:
          "bg-[var(--pw-ink)] text-white border border-[var(--pw-ink)] hover:bg-[#2F2D27] shadow-[var(--pw-shadow-card)]",
        /** Secondary white pill with thin light border */
        secondary:
          "bg-[var(--pw-surface)] text-[var(--pw-ink)] border border-[var(--pw-border)] hover:bg-[var(--pw-surface-subtle)] hover:border-[var(--pw-border-strong)] shadow-[var(--pw-shadow-card)]",
        ghost:
          "bg-transparent text-[var(--pw-ink-secondary)] border border-transparent hover:bg-[var(--pw-surface-muted)] hover:text-[var(--pw-ink)]",
        danger:
          "bg-[var(--pw-danger)] text-white border border-[var(--pw-danger)] hover:bg-[var(--pw-danger-hover)]",
      },
      size: {
        sm: "h-8 px-3.5 text-[12px]",
        md: "h-10 px-5 text-[14px]",
        lg: "h-11 px-6 text-[15px]",
        icon: "h-10 w-10 p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
)

export interface PwButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof pwButtonVariants> {
  asChild?: boolean
  loading?: boolean
}

export const PwButton = React.forwardRef<HTMLButtonElement, PwButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, disabled, children, ...props }, ref) => {
    if (asChild) {
      return (
        <Slot
          ref={ref}
          className={cn(pwButtonVariants({ variant, size, className }))}
          {...props}
        >
          {children}
        </Slot>
      )
    }

    return (
      <button
        ref={ref}
        data-pw-variant={variant || "primary"}
        disabled={disabled || loading}
        className={cn(pwButtonVariants({ variant, size, className }))}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />}
        {children}
      </button>
    )
  }
)
PwButton.displayName = "PwButton"

export { pwButtonVariants }
