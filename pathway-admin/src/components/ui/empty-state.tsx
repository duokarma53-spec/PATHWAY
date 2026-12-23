import * as React from "react"
import { LucideIcon } from "lucide-react"
import { Button } from "./button"
import { cn } from "@/lib/utils"

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
  className?: string
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center p-8 text-center rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)]",
        className
      )}
    >
      <div className="h-10 w-10 rounded-[4px] bg-[var(--ds-bg)] border border-[var(--ds-border)] flex items-center justify-center text-[var(--ds-text-secondary)] mb-4">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-[16px] font-semibold text-[var(--ds-text)]">{title}</h3>
      <p className="text-[14px] text-[var(--ds-text-secondary)] max-w-sm mt-1 mb-5">
        {description}
      </p>
      {actionLabel && onAction && (
        <Button onClick={onAction} size="sm">
          {actionLabel}
        </Button>
      )}
    </div>
  )
}
