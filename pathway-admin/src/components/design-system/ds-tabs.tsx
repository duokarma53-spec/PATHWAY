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
        "glass-pill relative flex w-full flex-wrap items-center gap-1.5 rounded-[18px] p-1.5 sm:inline-flex sm:w-auto sm:gap-1 sm:rounded-full sm:p-1",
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
          className="pw-liquid-sliding-indicator pointer-events-none absolute top-0 left-0 rounded-full bg-[#E99445] shadow-[0_4px_12px_-2px_rgba(233,148,69,0.45)]"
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
              "relative z-[1] inline-flex max-w-full items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] sm:gap-2 sm:px-3.5 sm:text-[13px] transition-colors whitespace-nowrap cursor-pointer",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]",
              active
                ? "text-white font-semibold"
                : "text-[#585651] hover:text-[#33312E] font-medium"
            )}
          >
            <span>{item.label}</span>
            {typeof item.count === "number" && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none",
                  active
                    ? "bg-white/25 text-white"
                    : "bg-[#8F8270]/15 text-[#77736C]"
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
