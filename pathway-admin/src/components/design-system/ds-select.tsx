"use client"

import * as React from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"

export interface PwSelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  hint?: string
  error?: string
}

export const PwSelect = React.forwardRef<HTMLSelectElement, PwSelectProps>(
  ({ className, label, hint, error, id, children, ...props }, ref) => {
    const generatedId = React.useId()
    const selectId = id || generatedId

    return (
      <div className="space-y-1.5 w-full min-w-0">
        {label && (
          <label
            htmlFor={selectId}
            className="block text-[13px] font-medium text-[var(--pw-ink)]"
          >
            {label}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            aria-invalid={Boolean(error)}
            className={cn(
              "h-10 w-full appearance-none rounded-[var(--pw-radius-control)] border bg-[var(--pw-surface)] pl-3.5 pr-10 text-[14px] text-[var(--pw-ink)] tabular-nums transition-colors cursor-pointer",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pw-orange)] focus-visible:border-[var(--pw-ink)]",
              "disabled:cursor-not-allowed disabled:bg-[var(--pw-surface-subtle)] disabled:text-[var(--pw-ink-muted)]",
              error ? "border-[var(--pw-danger)]" : "border-[var(--pw-border)]",
              className
            )}
            {...props}
          >
            {children}
          </select>
          <ChevronDown
            className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--pw-ink-secondary)]"
            aria-hidden="true"
          />
        </div>
        {error ? (
          <p role="alert" className="text-[12px] font-medium text-[var(--pw-danger)]">
            {error}
          </p>
        ) : hint ? (
          <p className="text-[12px] text-[var(--pw-ink-secondary)]">{hint}</p>
        ) : null}
      </div>
    )
  }
)
PwSelect.displayName = "PwSelect"
