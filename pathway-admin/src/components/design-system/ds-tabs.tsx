"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export interface PwTabItem<T extends string = string> {
  value: T
  label: string
  count?: number
}

interface PwTabsProps<T extends string = string> {
  items: PwTabItem<T>[]
  value: T
  onValueChange: (value: T) => void
  className?: string
  ariaLabel?: string
}

export function PwTabs<T extends string = string>({
  items,
  value,
  onValueChange,
  className,
  ariaLabel = "Section tabs",
}: PwTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex flex-wrap items-center gap-1 rounded-[9999px] border border-[var(--pw-border)] bg-[var(--pw-surface)] p-1 shadow-[var(--pw-shadow-card)]",
        className
      )}
    >
      {items.map((item) => {
        const active = item.value === value
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onValueChange(item.value)}
            className={cn(
              "inline-flex items-center gap-2 rounded-[9999px] px-4 py-1.5 text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pw-orange)]",
              active
                ? "bg-[var(--pw-ink)] text-white font-semibold"
                : "text-[var(--pw-ink-secondary)] hover:text-[var(--pw-ink)] hover:bg-[var(--pw-surface-subtle)]"
            )}
          >
            <span>{item.label}</span>
            {typeof item.count === "number" && (
              <span
                className={cn(
                  "rounded-[9999px] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none",
                  active
                    ? "bg-white/15 text-white"
                    : "bg-[var(--pw-surface-muted)] text-[var(--pw-ink-secondary)]"
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
