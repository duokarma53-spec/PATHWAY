"use client"

import * as React from "react"
import { ArrowDownRight, ArrowUpRight } from "lucide-react"
import { cn } from "@/lib/utils"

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
    <div
      className={cn(
        "rounded-[var(--pw-radius-card)] p-5 border transition-colors shadow-[var(--pw-shadow-card)]",
        isOrange
          ? "bg-[var(--pw-orange)] border-[var(--pw-orange)] text-[var(--pw-orange-ink)]"
          : isDark
          ? "bg-[var(--pw-ink)] border-[var(--pw-ink)] text-white"
          : "bg-[var(--pw-surface)] border-[var(--pw-border)] text-[var(--pw-ink)]",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p
          className={cn(
            "text-[13px] font-medium truncate",
            isOrange
              ? "text-[var(--pw-orange-ink)]/85"
              : isDark
              ? "text-white/75"
              : "text-[var(--pw-ink-secondary)]"
          )}
        >
          {title}
        </p>
        {Icon && (
          <span
            className={cn(
              "h-9 w-9 rounded-[9999px] flex items-center justify-center shrink-0 border",
              isOrange
                ? "bg-white/25 border-black/15 text-[var(--pw-orange-ink)]"
                : isDark
                ? "bg-white/10 border-white/15 text-white"
                : "bg-[var(--pw-surface-subtle)] border-[var(--pw-border)] text-[var(--pw-ink)]"
            )}
            aria-hidden="true"
          >
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>

      <div
        className={cn(
          "mt-3 text-[30px] leading-[1.1] font-bold tracking-tight tabular-nums",
          isOrange ? "text-[var(--pw-orange-ink)]" : isDark ? "text-white" : "text-[var(--pw-ink)]"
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
                  ? "bg-white/85 text-[var(--pw-ink)]"
                  : isDark
                  ? "bg-white/15 text-white"
                  : deltaPositive
                  ? "bg-[var(--pw-success-soft)] text-[var(--pw-success)]"
                  : "bg-[var(--pw-danger-soft)] text-[var(--pw-danger)]"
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
                isOrange
                  ? "text-[var(--pw-orange-ink)]/85"
                  : isDark
                  ? "text-white/75"
                  : "text-[var(--pw-ink-secondary)]"
              )}
            >
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
