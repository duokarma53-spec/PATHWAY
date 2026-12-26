import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[9999px] text-[14px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pw-orange)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--pw-bg)] disabled:pointer-events-none disabled:opacity-50 select-none cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-[#E99445] text-white border border-white/35 shadow-[0_8px_20px_-6px_rgba(205,120,48,0.48)] hover:bg-[#DF8633]",
        destructive:
          "bg-[#C84979] text-white border border-white/30 hover:bg-[#B23866]",
        outline:
          "border border-white/60 bg-white/55 text-[#33312E] hover:bg-white/80",
        secondary:
          "border border-white/60 bg-white/55 text-[#33312E] hover:bg-white/80",
        ghost:
          "bg-transparent text-[#77736C] hover:bg-[#8F8270]/15 hover:text-[#33312E]",
        link:
          "bg-transparent text-[#B45D14] underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2 text-[14px]",
        sm: "h-8 px-3.5 text-[12px]",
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
