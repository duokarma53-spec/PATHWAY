"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"

export interface PwDrawerProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: React.ReactNode
  footer?: React.ReactNode
  width?: "sm" | "md" | "lg"
  className?: string
}

const WIDTH_CLASSES: Record<NonNullable<PwDrawerProps["width"]>, string> = {
  sm: "sm:max-w-sm",
  md: "sm:max-w-md",
  lg: "sm:max-w-xl",
}

export function PwDrawer({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  width = "md",
  className,
}: PwDrawerProps) {
  const [mounted, setMounted] = React.useState(false)
  const titleId = React.useId()
  const descId = React.useId()

  React.useEffect(() => {
    setMounted(true)
  }, [])

  React.useEffect(() => {
    if (!open) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        onOpenChange(false)
      }
    }
    window.addEventListener("keydown", handleKey)
    return () => window.removeEventListener("keydown", handleKey)
  }, [open, onOpenChange])

  if (!mounted || !open) return null

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#140D0A]/70 backdrop-blur-[4px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onOpenChange(false)
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className={cn(
          "relative w-full h-full bg-[#1E130D] border-l border-[rgba(246,215,176,0.28)] shadow-[inset_0_1.5px_0_rgba(251,243,234,0.24),0_28px_60px_-16px_rgba(8,4,2,0.94)] sm:rounded-l-[28px] flex flex-col overflow-hidden text-[#FBF3EA]",
          WIDTH_CLASSES[width],
          className
        )}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[rgba(246,215,176,0.14)] shrink-0">
          <div className="min-w-0">
            <h2 id={titleId} className="text-[18px] font-bold text-[#FBF3EA] leading-snug">
              {title}
            </h2>
            {description && (
              <p id={descId} className="text-[13px] text-[#C9B5A6] mt-1">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close drawer"
            className="h-8 w-8 rounded-[9999px] border border-[rgba(246,215,176,0.22)] bg-[rgba(20,13,10,0.68)] text-[#C9B5A6] hover:text-[#FBF3EA] hover:bg-[rgba(246,215,176,0.12)] flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4A261]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 py-5 overflow-y-auto custom-scrollbar flex-1">{children}</div>

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2.5 px-6 py-4 border-t border-[rgba(246,215,176,0.14)] bg-[rgba(20,13,10,0.52)] shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
