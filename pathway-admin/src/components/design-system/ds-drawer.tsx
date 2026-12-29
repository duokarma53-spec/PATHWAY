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
      className="fixed inset-0 z-50 flex justify-end bg-[#33312E]/30 backdrop-blur-[4px]"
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
          "glass-overlay relative w-full min-w-0 h-full sm:rounded-l-[28px] flex flex-col overflow-hidden text-[#33312E]",
          WIDTH_CLASSES[width],
          className
        )}
      >
        <div
          className="flex items-start justify-between gap-3 px-4 sm:px-6 pb-4 sm:py-5 border-b border-[#8F8270]/18 bg-white/30 shrink-0"
          style={{ paddingTop: "max(1rem, env(safe-area-inset-top, 1rem))" }}
        >
          <div className="min-w-0 flex-1">
            <h2
              id={titleId}
              className="font-display text-[17px] sm:text-[18px] font-bold text-[#33312E] leading-snug break-words [overflow-wrap:anywhere]"
            >
              {title}
            </h2>
            {description && (
              <p
                id={descId}
                className="text-[12.5px] sm:text-[13px] text-[#6B665F] leading-relaxed mt-1 break-words [overflow-wrap:anywhere]"
              >
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close drawer"
            className="h-9 w-9 sm:h-8 sm:w-8 mt-0.5 rounded-full border border-[#8F8270]/25 bg-white/65 text-[#6B665F] hover:text-[#33312E] hover:bg-white/90 flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-4 sm:px-6 py-4 sm:py-5 overflow-y-auto overscroll-y-contain custom-scrollbar pw-ios-scroll flex-1 min-w-0">
          {children}
        </div>

        {footer && (
          <div
            className="flex flex-wrap items-center justify-end gap-2.5 px-4 sm:px-6 pt-3.5 sm:py-4 border-t border-[#8F8270]/18 bg-white/30 shrink-0"
            style={{ paddingBottom: "max(0.95rem, env(safe-area-inset-bottom, 0.95rem))" }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
