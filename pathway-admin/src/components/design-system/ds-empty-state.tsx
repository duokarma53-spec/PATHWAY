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
        "flex flex-col items-center justify-center text-center rounded-[16px] border border-dashed border-[rgba(245,238,231,0.16)] bg-[rgba(33,19,14,0.45)] px-6 py-8",
        className
      )}
    >
      <div className="h-10 w-10 rounded-[12px] bg-[rgba(242,138,53,0.12)] border border-[rgba(242,138,53,0.24)] flex items-center justify-center mb-3">
        <Icon className="h-4.5 w-4.5 text-[#F28A35]" aria-hidden="true" />
      </div>
      <h3 className="text-[14px] font-semibold text-[#F5EEE7]">{title}</h3>
      {description && (
        <p className="text-[13px] text-[#B9A99D] mt-1 max-w-sm leading-relaxed">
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
