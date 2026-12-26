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
            "text-[11.5px] font-semibold uppercase tracking-[0.06em] truncate",
            isOrange ? "text-[#F28A35]" : "text-[#B9A99D]"
          )}
        >
          {title}
        </p>
        {Icon && (
          <span
            className={cn(
              "h-8 w-8 rounded-[10px] flex items-center justify-center shrink-0 border",
              isOrange
                ? "bg-[rgba(242,138,53,0.16)] border-[rgba(242,138,53,0.34)] text-[#F28A35]"
                : "bg-[rgba(245,238,231,0.06)] border-[rgba(245,238,231,0.12)] text-[#A6754B]"
            )}
            aria-hidden="true"
          >
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>

      <div className="mt-3 text-[28px] leading-[1.1] font-bold tracking-[-0.02em] text-[#F5EEE7] tabular-nums">
        {value}
      </div>

      {(delta || subtitle) && (
        <div className="mt-2.5 flex items-center gap-2 text-[12px]">
          {delta && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 px-2 py-0.5 rounded-[6px] font-semibold tabular-nums shrink-0",
                deltaPositive
                  ? "bg-[rgba(88,185,135,0.14)] text-[#58B987]"
                  : "bg-[rgba(240,113,103,0.14)] text-[#F07167]"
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
            <span className="truncate text-[#B9A99D]">{subtitle}</span>
          )}
        </div>
      )}
    </LiquidCard>
  )
}
