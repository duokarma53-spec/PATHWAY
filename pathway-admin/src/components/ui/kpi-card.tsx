import * as React from "react"
import { Card, CardContent } from "@/components/ui/card"
import { ArrowUpRight, ArrowDownRight } from "lucide-react"
import { cn } from "@/lib/utils"

interface KPICardProps {
  title: string
  value: string | number
  subtitle?: string
  trend?: string
  trendPositive?: boolean
  icon: React.ElementType
  iconColor?: string
  iconBg?: string
  className?: string
}

export function KPICard({
  title,
  value,
  subtitle,
  trend,
  trendPositive = true,
  icon: Icon,
  iconColor = "text-[var(--ds-accent)]",
  iconBg,
  className,
}: KPICardProps) {
  return (
    <Card className={cn("rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)]", className)}>
      <CardContent className="p-4 md:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p className="text-[12px] font-medium text-[var(--ds-text-secondary)] truncate">
              {title}
            </p>
            <div className="text-[24px] leading-8 font-semibold text-[var(--ds-text)] tabular-nums">
              {value}
            </div>
          </div>
          <div
            className={cn(
              "h-9 w-9 rounded-[4px] flex items-center justify-center shrink-0 border border-[var(--ds-border)] bg-[var(--ds-bg)]",
              iconBg
            )}
          >
            <Icon className={cn("h-4 w-4", iconColor)} aria-hidden="true" />
          </div>
        </div>

        {(subtitle || trend) && (
          <div className="flex items-center gap-2 mt-3 pt-3 border-t border-[var(--ds-border)] text-[12px]">
            {trend && (
              <span
                className={cn(
                  "inline-flex items-center gap-1 font-medium px-2 py-0.5 rounded-[4px] border shrink-0 tabular-nums",
                  trendPositive
                    ? "text-[var(--ds-success)] bg-[var(--ds-success-subtle)] border-[var(--ds-border)]"
                    : "text-[var(--ds-danger)] bg-[var(--ds-danger-subtle)] border-[var(--ds-border)]"
                )}
              >
                {trendPositive ? (
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {trend}
              </span>
            )}
            {subtitle && (
              <span className="text-[var(--ds-text-secondary)] truncate">{subtitle}</span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
