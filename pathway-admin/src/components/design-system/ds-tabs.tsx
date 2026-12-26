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

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "relative inline-flex flex-wrap items-center gap-1 rounded-[26px] border border-[rgba(246,215,176,0.28)] bg-[linear-gradient(155deg,rgba(46,26,17,0.88)_0%,rgba(22,14,10,0.9)_100%)] p-1 shadow-[inset_0_1px_0_rgba(251,243,234,0.26),0_14px_30px_-10px_rgba(8,4,2,0.82)]",
        className
      )}
    >
      {indicator && (
        <span
          aria-hidden="true"
          style={{
            width: indicator.width,
            height: indicator.height,
            transform: `translate3d(${indicator.left - 4}px, ${indicator.top - 4}px, 0)`,
          }}
          className="pw-liquid-sliding-indicator pointer-events-none absolute top-1 left-1 rounded-[9999px] bg-[linear-gradient(145deg,#F6D7B0_0%,#F4A261_30%,#E8742C_100%)] shadow-[inset_0_1.5px_0_rgba(251,243,234,0.8),0_6px_16px_-4px_rgba(14,7,4,0.72)]"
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
              "relative z-[1] inline-flex items-center gap-2 rounded-[9999px] px-4 py-1.5 text-[13px] transition-colors whitespace-nowrap cursor-pointer",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4A261]",
              active
                ? "text-[#140D0A] font-semibold"
                : "text-[#C9B5A6] hover:text-[#FBF3EA] font-medium"
            )}
          >
            <span>{item.label}</span>
            {typeof item.count === "number" && (
              <span
                className={cn(
                  "rounded-[9999px] px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none",
                  active
                    ? "bg-[rgba(20,13,10,0.18)] text-[#140D0A]"
                    : "bg-[rgba(246,215,176,0.12)] text-[#C9B5A6]"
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
