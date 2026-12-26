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
          "bg-[linear-gradient(155deg,#F6D7B0_0%,#F4A261_24%,#E8742C_78%,#C2531C_100%)] text-[#140D0A] border border-[rgba(251,243,234,0.55)] shadow-[inset_0_1.5px_0_rgba(251,243,234,0.75),0_8px_18px_-6px_rgba(10,5,3,0.82)] hover:brightness-105",
        destructive:
          "bg-[#C2531C] text-[#FBF3EA] border border-[rgba(246,215,176,0.36)] hover:bg-[#E8742C]",
        outline:
          "border border-[rgba(246,215,176,0.3)] bg-[rgba(46,27,17,0.82)] text-[#FBF3EA] hover:border-[rgba(246,215,176,0.5)] hover:bg-[rgba(64,37,23,0.9)]",
        secondary:
          "border border-[rgba(246,215,176,0.32)] bg-[rgba(46,27,17,0.86)] text-[#FBF3EA] hover:border-[rgba(246,215,176,0.52)]",
        ghost:
          "bg-transparent text-[#C9B5A6] hover:bg-[rgba(246,215,176,0.12)] hover:text-[#FBF3EA]",
        link:
          "bg-transparent text-[#F4A261] underline-offset-4 hover:underline",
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
