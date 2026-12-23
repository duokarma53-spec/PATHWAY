import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[4px] text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ds-surface)] disabled:pointer-events-none disabled:opacity-50 select-none",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--ds-accent)] text-white border border-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)]",
        destructive:
          "bg-[var(--ds-danger)] text-white border border-[var(--ds-danger)] hover:bg-[var(--ds-danger-hover)]",
        outline:
          "border border-[var(--ds-border)] bg-[var(--ds-surface)] text-[var(--ds-text)] hover:bg-[var(--ds-bg)]",
        secondary:
          "border border-[var(--ds-border)] bg-[var(--ds-surface)] text-[var(--ds-text)] hover:bg-[var(--ds-bg)]",
        ghost:
          "bg-transparent text-[var(--ds-text-secondary)] hover:bg-[var(--ds-bg)] hover:text-[var(--ds-text)]",
        link:
          "bg-transparent text-[var(--ds-accent)] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2 text-[14px]",
        sm: "h-8 px-3 text-[12px]",
        lg: "h-11 px-6 text-[16px]",
        icon: "h-9 w-9 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
