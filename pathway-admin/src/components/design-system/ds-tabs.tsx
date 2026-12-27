"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export interface PwTabItem<T extends string = string> {
  value: T
  label: string
  count?: number
}

interface PwTabsProps<T extends string = string> {
  items: PwTabItem<T>[]
  value: T
  onValueChange: (value: T) => void
  className?: string
  ariaLabel?: string
}

export function PwTabs<T extends string = string>({
  items,
  value,
  onValueChange,
  className,
  ariaLabel = "Section tabs",
}: PwTabsProps<T>) {
  const containerRef = React.useRef<HTMLDivElement>(null)
  const itemRefs = React.useRef<Record<string, HTMLButtonElement | null>>({})
  const [indicator, setIndicator] = React.useState<{
    left: number
    top: number
    width: number
    height: number
  } | null>(null)

  const measure = React.useCallback(() => {
    const activeEl = itemRefs.current[value]
    if (!activeEl) {
      setIndicator(null)
      return
    }
    setIndicator({
      left: activeEl.offsetLeft,
      top: activeEl.offsetTop,
      width: activeEl.offsetWidth,
      height: activeEl.offsetHeight,
    })
  }, [value])

  React.useLayoutEffect(() => {
    measure()
  }, [measure, items])

  React.useEffect(() => {
    const node = containerRef.current
    if (!node || typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(() => measure())
    observer.observe(node)
    return () => observer.disconnect()
  }, [measure])

  const mobileLayoutClass =
    items.length === 2
      ? "grid grid-cols-2"
      : items.length === 3
        ? "grid grid-cols-3"
        : items.length >= 4 && items.length % 2 === 0
          ? "grid grid-cols-2"
          : "flex flex-wrap"

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "glass-pill relative w-full items-center gap-1 rounded-[18px] p-1.5 sm:inline-flex sm:w-auto sm:flex-wrap sm:gap-1 sm:rounded-full sm:p-1",
        mobileLayoutClass,
        className
      )}
    >
      {indicator && (
        <span
          aria-hidden="true"
          style={{
            width: indicator.width,
            height: indicator.height,
            transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
          }}
          className="pw-liquid-sliding-indicator pointer-events-none absolute top-0 left-0 rounded-[12px] sm:rounded-full bg-[#E99445] shadow-[0_6px_16px_-4px_rgba(233,148,69,0.5)]"
        />
      )}

      {items.map((item) => {
        const active = item.value === value
        return (
          <button
            key={item.value}
            ref={(el) => {
              itemRefs.current[item.value] = el
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onValueChange(item.value)}
            className={cn(
              "relative z-[1] inline-flex w-full min-w-0 items-center justify-between gap-2 rounded-[12px] px-3.5 py-2 text-[13px] transition-colors whitespace-nowrap cursor-pointer",
              "sm:w-auto sm:justify-center sm:rounded-full sm:px-3.5 sm:py-1.5 sm:text-[13px]",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]",
              active
                ? "text-white font-semibold"
                : "text-[#4D4A44] hover:text-[#2B2925] hover:bg-white/40 font-medium",
              items.length >= 5 && items.length % 2 === 1 ? "flex-1 min-w-[calc(50%-4px)] sm:flex-none sm:min-w-0" : ""
            )}
          >
            <span className="min-w-0 text-left leading-tight">{item.label}</span>
            {typeof item.count === "number" && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none shrink-0",
                  active
                    ? "bg-white/25 text-white"
                    : "bg-[#8F8270]/18 text-[#585651]"
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
