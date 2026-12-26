"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export interface LiquidTabItem<T extends string = string> {
  value: T
  label: string
}

interface LiquidSlidingTabsProps<T extends string = string> {
  items: LiquidTabItem<T>[]
  value: T
  onValueChange: (value: T) => void
  ariaLabel?: string
  className?: string
}

export function LiquidSlidingTabs<T extends string = string>({
  items,
  value,
  onValueChange,
  ariaLabel = "Work scope filter",
  className,
}: LiquidSlidingTabsProps<T>) {
  const containerRef = React.useRef<HTMLDivElement>(null)
  const itemRefs = React.useRef<Record<string, HTMLButtonElement | null>>({})
  const [indicator, setIndicator] = React.useState<{ left: number; width: number } | null>(null)

  const measure = React.useCallback(() => {
    const activeEl = itemRefs.current[value]
    if (!activeEl) return
    setIndicator({
      left: activeEl.offsetLeft,
      width: activeEl.offsetWidth,
    })
  }, [value])

  React.useLayoutEffect(() => {
    measure()
  }, [measure, items])

  React.useEffect(() => {
    const el = containerRef.current
    if (!el || typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(() => measure())
    ro.observe(el)
    return () => ro.disconnect()
  }, [measure])

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "glass-pill relative inline-flex items-center gap-1 rounded-full p-1",
        className
      )}
    >
      {indicator && (
        <span
          aria-hidden="true"
          style={{
            width: indicator.width,
            transform: `translate3d(${indicator.left - 4}px, 0, 0)`,
          }}
          className="pw-liquid-sliding-indicator pointer-events-none absolute top-1 left-1 bottom-1 rounded-full bg-[#E99445] shadow-[0_4px_12px_-2px_rgba(233,148,69,0.45)]"
        />
      )}
      {items.map((item) => {
        const active = item.value === value
        return (
          <button
            key={item.value}
            ref={(node) => {
              itemRefs.current[item.value] = node
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onValueChange(item.value)}
            className={cn(
              "relative z-[1] rounded-full px-4 py-1.5 text-[13px] whitespace-nowrap transition-colors duration-200 cursor-pointer",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]",
              active
                ? "text-white font-semibold"
                : "text-[#585651] hover:text-[#33312E] font-medium"
            )}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
