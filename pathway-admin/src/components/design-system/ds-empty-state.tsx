"use client"

import * as React from "react"
import { Inbox } from "lucide-react"
import { cn } from "@/lib/utils"
import { PwButton } from "./ds-button"

export interface PwEmptyStateProps {
  icon?: React.ElementType
  title: string
  description?: string
  actionLabel?: string
  onAction?: () => void
  className?: string
}

export function PwEmptyState({
  icon: Icon = Inbox,
  title,
  description,
  actionLabel,
  onAction,
  className,
}: PwEmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center rounded-[var(--pw-radius-card)] border border-dashed border-[var(--pw-border-strong)] bg-[var(--pw-surface)] px-6 py-12 shadow-[var(--pw-shadow-card)]",
        className
      )}
    >
      <div className="h-11 w-11 rounded-[9999px] bg-[var(--pw-surface-subtle)] border border-[var(--pw-border)] flex items-center justify-center mb-3.5">
        <Icon className="h-5 w-5 text-[var(--pw-ink-secondary)]" aria-hidden="true" />
      </div>
      <h3 className="text-[15px] font-semibold text-[var(--pw-ink)]">{title}</h3>
      {description && (
        <p className="text-[13px] text-[var(--pw-ink-secondary)] mt-1 max-w-sm leading-relaxed">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <PwButton type="button" variant="dark" size="sm" onClick={onAction} className="mt-4">
          {actionLabel}
        </PwButton>
      )}
    </div>
  )
}
