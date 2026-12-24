"use client"

import * as React from "react"
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatIstDate, toIstDateKey } from "@/lib/date-time"

export interface DatePickerProps {
  id?: string
  name?: string
  value?: string // YYYY-MM-DD
  onChange?: (value: string) => void
  placeholder?: string
  disabled?: boolean
  required?: boolean
  className?: string
  "aria-invalid"?: boolean
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]

export function DatePicker({
  id,
  name,
  value = "",
  onChange,
  placeholder = "Select date (IST)",
  disabled = false,
  required = false,
  className,
  "aria-invalid": ariaInvalid,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false)
  const containerRef = React.useRef<HTMLDivElement>(null)

  const initialMonth = React.useMemo(() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m] = value.split("-").map(Number)
      return new Date(y, m - 1, 1)
    }
    const todayKey = toIstDateKey(new Date())
    const [y, m] = todayKey.split("-").map(Number)
    return new Date(y, m - 1, 1)
  }, [value])

  const [viewMonth, setViewMonth] = React.useState<Date>(initialMonth)

  React.useEffect(() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m] = value.split("-").map(Number)
      setViewMonth(new Date(y, m - 1, 1))
    }
  }, [value])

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

  const todayKey = React.useMemo(() => toIstDateKey(new Date()), [])

  const year = viewMonth.getFullYear()
  const month = viewMonth.getMonth()
  const firstDayOffset = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const cells: Array<{ key: string; day: number } | null> = []
  for (let i = 0; i < firstDayOffset; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`
    cells.push({ key, day: d })
  }

  const displayLabel = value ? formatIstDate(value) : placeholder

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      {name ? <input type="hidden" name={name} value={value} required={required} /> : null}
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-haspopup="dialog"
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
        <CalendarIcon className="h-4 w-4 text-[var(--ds-text-secondary)] shrink-0" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose date"
          className="absolute left-0 mt-1.5 w-[272px] rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-3 shadow-[var(--ds-shadow-overlay)] z-[90]"
        >
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={() => setViewMonth(new Date(year, month - 1, 1))}
              className="h-7 w-7 rounded-[4px] flex items-center justify-center text-[var(--ds-text-secondary)] hover:bg-[var(--ds-bg)] hover:text-[var(--ds-text)]"
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-[14px] font-semibold text-[var(--ds-text)]">
              {viewMonth.toLocaleDateString("en-GB", { month: "short", year: "numeric" })}
            </span>
            <button
              type="button"
              onClick={() => setViewMonth(new Date(year, month + 1, 1))}
              className="h-7 w-7 rounded-[4px] flex items-center justify-center text-[var(--ds-text-secondary)] hover:bg-[var(--ds-bg)] hover:text-[var(--ds-text)]"
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[12px] text-[var(--ds-text-secondary)] mb-1">
            {WEEKDAYS.map((w) => (
              <div key={w} className="py-1 font-medium">
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 tabular-nums">
            {cells.map((cell, idx) =>
              cell === null ? (
                <div key={`empty-${idx}`} />
              ) : (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => {
                    onChange?.(cell.key)
                    setOpen(false)
                  }}
                  className={cn(
                    "h-8 rounded-[4px] text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)]",
                    value === cell.key
                      ? "bg-[var(--ds-accent)] text-white font-semibold"
                      : cell.key === todayKey
                      ? "border border-[var(--ds-accent)] text-[var(--ds-accent)] hover:bg-[var(--ds-accent-subtle)]"
                      : "text-[var(--ds-text)] hover:bg-[var(--ds-bg)]"
                  )}
                >
                  {cell.day}
                </button>
              )
            )}
          </div>

          <div className="mt-2 pt-2 border-t border-[var(--ds-border)] flex items-center justify-between text-[12px]">
            <button
              type="button"
              onClick={() => {
                onChange?.(todayKey)
                setOpen(false)
              }}
              className="text-[var(--ds-accent)] font-medium hover:underline"
            >
              Today ({formatIstDate(todayKey)})
            </button>
            {value && !required && (
              <button
                type="button"
                onClick={() => {
                  onChange?.("")
                  setOpen(false)
                }}
                className="text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
