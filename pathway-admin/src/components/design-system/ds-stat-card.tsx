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
      className={cn("p-5", className)}
    >
      <div className="flex items-start justify-between gap-3">
        <p
          className={cn(
            "text-[13px] font-medium truncate",
            isOrange
              ? "font-semibold text-[#140D0A]/85"
              : "text-[#C9B5A6]"
          )}
        >
          {title}
        </p>
        {Icon && (
          <span
            className={cn(
              "h-9 w-9 rounded-[9999px] flex items-center justify-center shrink-0 border",
              isOrange
                ? "bg-[rgba(20,13,10,0.14)] border-[rgba(20,13,10,0.22)] text-[#140D0A]"
                : isDark
                ? "bg-[rgba(232,116,44,0.16)] border-[rgba(246,215,176,0.26)] text-[#F4A261]"
                : "bg-[rgba(246,215,176,0.1)] border-[rgba(246,215,176,0.22)] text-[#F6D7B0]"
            )}
            aria-hidden="true"
          >
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>

      <div
        className={cn(
          "mt-3 text-[32px] leading-[1.08] font-bold tracking-[-0.02em] tabular-nums",
          isOrange ? "text-[#140D0A]" : "text-[#FBF3EA]"
        )}
      >
        {value}
      </div>

      {(delta || subtitle) && (
        <div className="mt-3.5 flex items-center gap-2 text-[12px]">
          {delta && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 px-2 py-0.5 rounded-[9999px] font-semibold tabular-nums shrink-0",
                isOrange
                  ? "bg-[rgba(20,13,10,0.16)] text-[#140D0A]"
                  : deltaPositive
                  ? "bg-[rgba(244,162,97,0.18)] text-[#F4A261]"
                  : "bg-[rgba(194,83,28,0.3)] text-[#F6D7B0]"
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
            <span
              className={cn(
                "truncate",
                isOrange ? "text-[#140D0A]/80 font-medium" : "text-[#C9B5A6]"
              )}
            >
              {subtitle}
            </span>
          )}
        </div>
      )}
    </LiquidCard>
  )
}
