"use client"

import * as React from "react"
import { Clock } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatIstTime } from "@/lib/date-time"

export interface TimePickerProps {
  id?: string
  name?: string
  value?: string // HH:mm (24h)
  onChange?: (value: string) => void
  placeholder?: string
  disabled?: boolean
  required?: boolean
  className?: string
  "aria-invalid"?: boolean
}

const TIME_SLOTS: { value: string; label: string }[] = (() => {
  const slots: { value: string; label: string }[] = []
  for (let hour = 8; hour <= 21; hour++) {
    for (const min of [0, 15, 30, 45]) {
      const value = `${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}`
      slots.push({ value, label: formatIstTime(value) })
    }
  }
  return slots
})()

export function TimePicker({
  id,
  name,
  value = "",
  onChange,
  placeholder = "Select time (IST)",
  disabled = false,
  required = false,
  className,
  "aria-invalid": ariaInvalid,
}: TimePickerProps) {
  const [open, setOpen] = React.useState(false)
  const containerRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (!open) return
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation()
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", handleOutside)
    window.addEventListener("keydown", handleEsc, true)
    return () => {
      document.removeEventListener("mousedown", handleOutside)
      window.removeEventListener("keydown", handleEsc, true)
    }
  }, [open])

  const displayLabel = value ? formatIstTime(value) : placeholder

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      {name ? <input type="hidden" name={name} value={value} required={required} /> : null}
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={ariaInvalid}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex h-9 w-full items-center justify-between gap-2 rounded-[4px] border bg-[var(--ds-surface)] px-3 py-1.5 text-[14px] tabular-nums text-left transition-colors focus-visible:outline-none focus-visible:border-[var(--ds-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)]/25 disabled:cursor-not-allowed disabled:bg-[var(--ds-bg)] disabled:text-[var(--ds-text-secondary)]",
          ariaInvalid ? "border-[var(--ds-danger)]" : "border-[var(--ds-border)]",
          value ? "text-[var(--ds-text)]" : "text-[var(--ds-text-secondary)]"
        )}
      >
        <span className="truncate">{displayLabel}</span>
        <Clock className="h-4 w-4 text-[var(--ds-text-secondary)] shrink-0" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Choose time (India time)"
          className="absolute left-0 mt-1.5 w-full min-w-[200px] rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-2 shadow-[var(--ds-shadow-overlay)] z-[90] space-y-2"
        >
          <div className="max-h-48 overflow-y-auto custom-scrollbar space-y-0.5">
            {TIME_SLOTS.map((slot) => (
              <button
                key={slot.value}
                type="button"
                role="option"
                aria-selected={value === slot.value}
                onClick={() => {
                  onChange?.(slot.value)
                  setOpen(false)
                }}
                className={cn(
                  "w-full text-left px-2.5 py-1.5 rounded-[4px] text-[14px] tabular-nums transition-colors",
                  value === slot.value
                    ? "bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] font-semibold"
                    : "text-[var(--ds-text)] hover:bg-[var(--ds-bg)]"
                )}
              >
                {slot.label}
              </button>
            ))}
          </div>

          <div className="pt-2 border-t border-[var(--ds-border)] space-y-1">
            <label className="block text-[12px] text-[var(--ds-text-secondary)]">
              Exact time (IST)
            </label>
            <input
              type="time"
              value={value}
              onChange={(e) => onChange?.(e.target.value)}
              className="h-8 w-full rounded-[4px] border border-[var(--ds-border)] bg-[var(--ds-surface)] px-2 text-[14px] text-[var(--ds-text)] tabular-nums"
            />
          </div>
        </div>
      )}
    </div>
  )
}
