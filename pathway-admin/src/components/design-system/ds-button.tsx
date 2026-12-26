"use client"

import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"

const pwButtonVariants = cva(
  "inline-flex items-center justify-center gap-2 max-w-full whitespace-normal text-center leading-tight sm:whitespace-nowrap rounded-[9999px] text-[14px] font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pw-orange)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--pw-bg)] disabled:pointer-events-none disabled:opacity-50 select-none cursor-pointer",
  {
    variants: {
      variant: {
        /** Primary Orange Accent — dark espresso #140D0A text */
        primary:
          "bg-[var(--pw-orange)] text-[var(--pw-orange-ink)] border border-[var(--pw-orange)] hover:bg-[var(--pw-orange-hover)] hover:border-[var(--pw-orange-hover)] shadow-[var(--pw-shadow-card)]",
        /** Deep roasted espresso alternative */
        dark:
          "bg-[#2A1910] text-[#FBF3EA] border border-[rgba(246,215,176,0.34)] hover:bg-[#3A2216] shadow-[var(--pw-shadow-card)]",
        /** Secondary glass pill */
        secondary:
          "bg-[var(--pw-surface)] text-[var(--pw-ink)] border border-[var(--pw-border)] hover:bg-[var(--pw-surface-subtle)] hover:border-[var(--pw-border-strong)] shadow-[var(--pw-shadow-card)]",
        ghost:
          "bg-transparent text-[var(--pw-ink-secondary)] border border-transparent hover:bg-[var(--pw-surface-muted)] hover:text-[var(--pw-ink)]",
        danger:
          "bg-[#C2531C] text-[#FBF3EA] border border-[rgba(246,215,176,0.36)] hover:bg-[#E8742C]",
      },
      size: {
        sm: "min-h-8 py-1.5 px-3.5 text-[12px] sm:h-8 sm:py-0",
        md: "min-h-10 py-2 px-5 text-[14px] sm:h-10 sm:py-0",
        lg: "min-h-11 py-2.5 px-6 text-[15px] sm:h-11 sm:py-0",
        icon: "h-10 w-10 shrink-0 p-0",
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
          data-pw-variant={variant || "primary"}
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
