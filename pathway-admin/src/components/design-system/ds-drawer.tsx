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
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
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
          "relative w-full h-full bg-[var(--pw-surface)] border-l border-[var(--pw-border)] shadow-[var(--pw-shadow-overlay)] sm:rounded-l-[var(--pw-radius-modal)] flex flex-col overflow-hidden",
          WIDTH_CLASSES[width],
          className
        )}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-[var(--pw-border)] shrink-0">
          <div className="min-w-0">
            <h2 id={titleId} className="text-[18px] font-bold text-[var(--pw-ink)] leading-snug">
              {title}
            </h2>
            {description && (
              <p id={descId} className="text-[13px] text-[var(--pw-ink-secondary)] mt-1">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close drawer"
            className="h-8 w-8 rounded-[9999px] border border-[var(--pw-border)] bg-[var(--pw-surface)] text-[var(--pw-ink-secondary)] hover:text-[var(--pw-ink)] hover:bg-[var(--pw-surface-subtle)] flex items-center justify-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pw-orange)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 py-5 overflow-y-auto custom-scrollbar flex-1">{children}</div>

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2.5 px-6 py-4 border-t border-[var(--pw-border)] bg-[var(--pw-surface-subtle)] shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  )
}
