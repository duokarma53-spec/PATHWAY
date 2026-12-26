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
        "flex flex-col items-center justify-center text-center rounded-[24px] border border-dashed border-[rgba(246,215,176,0.28)] bg-[rgba(20,13,10,0.48)] px-6 py-9",
        className
      )}
    >
      <div className="h-11 w-11 rounded-[9999px] bg-[rgba(246,215,176,0.1)] border border-[rgba(246,215,176,0.24)] flex items-center justify-center mb-3">
        <Icon className="h-5 w-5 text-[#F6D7B0]" aria-hidden="true" />
      </div>
      <h3 className="text-[15px] font-semibold text-[#FBF3EA]">{title}</h3>
      {description && (
        <p className="text-[13px] text-[#C9B5A6] mt-1 max-w-sm leading-relaxed">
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
