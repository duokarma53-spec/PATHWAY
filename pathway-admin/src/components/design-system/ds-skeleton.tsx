"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export function PwSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-[12px] bg-[var(--pw-surface-muted)]",
        className
      )}
    />
  )
}

export function PwStatCardSkeleton() {
  return (
    <div className="rounded-[var(--pw-radius-card)] p-5 border border-[var(--pw-border)] bg-[var(--pw-surface)] shadow-[var(--pw-shadow-card)] space-y-3.5">
      <div className="flex items-center justify-between">
        <PwSkeleton className="h-4 w-24 rounded-[9999px]" />
        <PwSkeleton className="h-9 w-9 rounded-[9999px]" />
      </div>
      <PwSkeleton className="h-8 w-28" />
      <PwSkeleton className="h-4 w-36 rounded-[9999px]" />
    </div>
  )
}

export function PwTableSkeleton({ rows = 5, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div className="space-y-3 p-5" aria-label="Loading table rows">
      <div className="flex items-center gap-3 pb-2 border-b border-[var(--pw-border)]">
        {Array.from({ length: columns }).map((_, idx) => (
          <PwSkeleton key={idx} className="h-3.5 flex-1 rounded-[9999px]" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div key={rIdx} className="flex items-center gap-3 py-2">
          {Array.from({ length: columns }).map((_, cIdx) => (
            <PwSkeleton
              key={cIdx}
              className={cn(
                "h-4 flex-1",
                cIdx === columns - 1 && "max-w-[96px] rounded-[9999px]"
              )}
            />
          ))}
        </div>
      ))}
    </div>
  )
}
