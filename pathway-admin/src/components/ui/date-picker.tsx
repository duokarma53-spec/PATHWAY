import * as React from "react"

import { cn } from "@/lib/utils"

export interface DatePickerProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  showTime?: boolean
}

const DatePicker = React.forwardRef<HTMLInputElement, DatePickerProps>(
  ({ className, showTime = false, ...props }, ref) => {
    return (
      <input
        ref={ref}
        type={showTime ? "datetime-local" : "date"}
        className={cn(
          "flex h-9 w-full rounded-[4px] border border-[var(--ds-border)] bg-[var(--ds-surface)] px-3 py-1.5 text-[14px] text-[var(--ds-text)] tabular-nums transition-colors focus-visible:outline-none focus-visible:border-[var(--ds-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)]/25 disabled:cursor-not-allowed disabled:bg-[var(--ds-bg)] disabled:text-[var(--ds-text-secondary)]",
          className
        )}
        {...props}
      />
    )
  }
)
DatePicker.displayName = "DatePicker"

export { DatePicker }
