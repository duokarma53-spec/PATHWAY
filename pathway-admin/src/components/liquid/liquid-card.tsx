"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export interface LiquidCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "glass" | "opaque" | "hero"
  as?: "div" | "section" | "article"
}

export function LiquidCard({
  variant = "glass",
  as: Component = "section",
  className,
  children,
  onMouseMove,
  ...props
}: LiquidCardProps) {
  const cardRef = React.useRef<HTMLDivElement>(null)

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current
    if (el) {
      const rect = el.getBoundingClientRect()
      const x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 100
      const y = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 100
      el.style.setProperty("--lx", `${x.toFixed(1)}%`)
      el.style.setProperty("--ly", `${y.toFixed(1)}%`)
    }
    onMouseMove?.(e)
  }

  const baseClass =
    variant === "hero"
      ? "pw-liquid-card-hero"
      : variant === "opaque"
      ? "pw-liquid-card-opaque"
      : "pw-liquid-card"

  return (
    <Component
      ref={cardRef}
      onMouseMove={handleMouseMove}
      className={cn(baseClass, "overflow-hidden", className)}
      {...props}
    >
      <span className="pw-liquid-sheen" aria-hidden="true" />
      <div className="relative z-[3] h-full">{children}</div>
    </Component>
  )
}
