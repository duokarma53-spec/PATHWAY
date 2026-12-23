"use client"

import React from "react"
import { cn } from "@/lib/utils"

interface BrandLogoProps {
  size?: "xs" | "sm" | "md" | "lg" | "xl"
  className?: string
  withGlow?: boolean
}

const sizeMap = {
  xs: "w-7 h-7 min-w-[28px]",
  sm: "w-9 h-9 min-w-[36px]",
  md: "w-11 h-11 min-w-[44px]",
  lg: "w-16 h-16 min-w-[64px]",
  xl: "w-24 h-24 min-w-[96px]",
}

export function BrandLogo({ size = "sm", className }: BrandLogoProps) {
  return (
    <div
      className={cn(
        "relative rounded-[4px] flex items-center justify-center shrink-0 select-none bg-[var(--ds-surface)] p-0.5 border border-[var(--ds-border)] overflow-hidden",
        sizeMap[size],
        className
      )}
    >
      <img
        src="/images/logo.png"
        alt="Pathway Education Consultancy"
        width={40}
        height={40}
        style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", display: "block" }}
        className="w-full h-full object-contain"
      />
    </div>
  )
}
