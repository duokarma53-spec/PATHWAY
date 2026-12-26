"use client"

import * as React from "react"
import { ArrowDownRight, ArrowUpRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { LiquidCard } from "@/components/liquid/liquid-card"

export interface PwStatCardProps {
  title: string
  value: string | number
  subtitle?: string
  delta?: string
  deltaPositive?: boolean
  icon?: React.ElementType
  variant?: "default" | "orange" | "dark"
  className?: string
}

export function PwStatCard({
  title,
  value,
  subtitle,
  delta,
  deltaPositive = true,
  icon: Icon,
  variant = "default",
  className,
}: PwStatCardProps) {
  const isOrange = variant === "orange"
  const isDark = variant === "dark"

  return (
    <LiquidCard
      variant={isOrange ? "hero" : isDark ? "opaque" : "glass"}
      className={cn("glass-card-interactive p-5", className)}
    >
      <div className="flex items-start justify-between gap-3">
        <p
          className={cn(
            "text-[11.5px] font-semibold uppercase tracking-[0.06em] truncate",
            isOrange ? "text-white/90" : "text-[#77736C]"
          )}
        >
          {title}
        </p>
        {Icon && (
          <span
            className={cn(
              "h-8 w-8 rounded-[10px] flex items-center justify-center shrink-0 border",
              isOrange
                ? "bg-white/25 border-white/40 text-white"
                : "bg-white/55 border-white/70 text-[#E99445]"
            )}
            aria-hidden="true"
          >
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>

      <div
        className={cn(
          "font-display mt-3 text-[26px] leading-[1.1] font-bold tracking-[-0.02em] tabular-nums",
          isOrange ? "text-white" : "text-[#33312E]"
        )}
      >
        {value}
      </div>

      {(delta || subtitle) && (
        <div className="mt-2.5 flex items-center gap-2 text-[12px]">
          {delta && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full font-semibold tabular-nums shrink-0",
                isOrange
                  ? "bg-white/25 text-white"
                  : deltaPositive
                  ? "bg-[#59AD58]/16 text-[#2E7D2D]"
                  : "bg-[#C84979]/15 text-[#A92D5D]"
              )}
            >
              {deltaPositive ? (
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              ) : (
                <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
              )}
              {delta}
            </span>
          )}
          {subtitle && (
            <span className={cn("truncate", isOrange ? "text-white/85" : "text-[#77736C]")}>
              {subtitle}
            </span>
          )}
        </div>
      )}
    </LiquidCard>
  )
}
