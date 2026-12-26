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
        "glass-pill flex flex-col items-center justify-center text-center rounded-[20px] border border-dashed border-[#8F8270]/30 px-6 py-8",
        className
      )}
    >
      <div className="h-10 w-10 rounded-full bg-[#E99445]/15 border border-[#E99445]/30 flex items-center justify-center mb-3">
        <Icon className="h-4.5 w-4.5 text-[#B45D14]" aria-hidden="true" />
      </div>
      <h3 className="font-display text-[14.5px] font-bold text-[#33312E]">{title}</h3>
      {description && (
        <p className="text-[13px] text-[#77736C] mt-1 max-w-sm leading-relaxed">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <PwButton type="button" variant="secondary" size="sm" onClick={onAction} className="mt-4">
          {actionLabel}
        </PwButton>
      )}
    </div>
  )
}
