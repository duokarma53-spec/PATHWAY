"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"

export interface PwModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: React.ReactNode
  footer?: React.ReactNode
  size?: "sm" | "md" | "lg"
  className?: string
}

const SIZE_CLASSES: Record<NonNullable<PwModalProps["size"]>, string> = {
  sm: "max-w-md",
  md: "max-w-lg",
  lg: "max-w-2xl",
}

export function PwModal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  size = "md",
  className,
}: PwModalProps) {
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#33312E]/30 backdrop-blur-[4px]"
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
          "glass-overlay relative w-full rounded-[24px] flex flex-col max-h-[90vh] overflow-hidden text-[#33312E]",
          SIZE_CLASSES[size],
          className
        )}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4.5 border-b border-[#8F8270]/20 bg-white/25 shrink-0">
          <div className="min-w-0">
            <h2 id={titleId} className="font-display text-[18px] font-bold text-[#33312E] leading-snug">
              {title}
            </h2>
            {description && (
              <p id={descId} className="text-[13px] text-[#77736C] mt-0.5">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close modal"
            className="h-8 w-8 rounded-full border border-[#8F8270]/25 bg-white/55 text-[#77736C] hover:text-[#33312E] hover:bg-white/85 flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 py-5 overflow-y-auto custom-scrollbar flex-1">{children}</div>

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2.5 px-6 py-4 border-t border-[#8F8270]/20 bg-white/25 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
