"use client"

import * as React from "react"
import { AlertCircle, RefreshCw } from "lucide-react"
import { cn } from "@/lib/utils"
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error"
import { PwButton } from "./ds-button"

export interface PwErrorStateProps {
  title?: string
  message: string
  onRetry?: () => void
  retryLabel?: string
  className?: string
}

export function PwErrorState({
  title = "Unable to load data",
  message,
  onRetry,
  retryLabel = "Try again",
  className,
}: PwErrorStateProps) {
  const safeMessage = toFriendlyErrorMessage(
    message,
    "Unable to load data right now. Please try again."
  )
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-[24px] border border-[rgba(244,162,97,0.34)] bg-[rgba(194,83,28,0.22)] px-5 py-4 text-[#FBF3EA] shadow-[inset_0_1px_0_rgba(251,243,234,0.2)]",
        className
      )}
    >
      <div className="flex items-start gap-3 min-w-0">
        <span
          className="h-9 w-9 rounded-[9999px] bg-[#140D0A] border border-[rgba(244,162,97,0.35)] flex items-center justify-center shrink-0 mt-0.5"
          aria-hidden="true"
        >
          <AlertCircle className="h-4 w-4 text-[#F4A261]" />
        </span>
        <div className="min-w-0">
          <h3 className="text-[14px] font-semibold text-[#F6D7B0]">{title}</h3>
          <p className="text-[13px] text-[#C9B5A6] mt-0.5 break-words">{safeMessage}</p>
        </div>
      </div>
      {onRetry && (
        <PwButton
          type="button"
          variant="secondary"
          size="sm"
          onClick={onRetry}
          className="shrink-0 self-start sm:self-center"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{retryLabel}</span>
        </PwButton>
      )}
    </div>
  )
}
