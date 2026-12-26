import * as React from "react"

import { cn } from "@/lib/utils"

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-9 w-full rounded-[12px] border border-[var(--ds-border)] bg-[var(--ds-surface)] px-3 py-1.5 text-[14px] text-[var(--ds-text)] placeholder:text-[var(--ds-text-secondary)] tabular-nums transition-colors file:border-0 file:bg-transparent file:text-[14px] file:font-medium file:text-[var(--ds-text)] focus-visible:outline-none focus-visible:border-[var(--ds-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)]/25 disabled:cursor-not-allowed disabled:bg-[var(--ds-bg)] disabled:text-[var(--ds-text-secondary)]",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[84px] w-full rounded-[12px] border border-[var(--ds-border)] bg-[var(--ds-surface)] px-3 py-2 text-[14px] text-[var(--ds-text)] placeholder:text-[var(--ds-text-secondary)] tabular-nums transition-colors focus-visible:outline-none focus-visible:border-[var(--ds-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)]/25 disabled:cursor-not-allowed disabled:bg-[var(--ds-bg)] disabled:text-[var(--ds-text-secondary)]",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Textarea.displayName = "Textarea"

export { Input, Textarea }
