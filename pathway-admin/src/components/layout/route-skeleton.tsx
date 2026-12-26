import { PwSkeleton, PwStatCardSkeleton, PwTableSkeleton } from "@/components/design-system"

export function RouteLoadingSkeleton({
  withStats = false,
  columns = 5,
  rows = 8,
}: {
  withStats?: boolean
  columns?: number
  rows?: number
}) {
  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-10 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <PwSkeleton className="h-8 w-52 rounded-[10px]" />
          <PwSkeleton className="h-4 w-72 rounded-[8px]" />
        </div>
        <div className="flex items-center gap-2">
          <PwSkeleton className="h-9 w-28 rounded-[9999px]" />
          <PwSkeleton className="h-9 w-32 rounded-[9999px]" />
        </div>
      </div>

      {withStats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <PwStatCardSkeleton />
          <PwStatCardSkeleton />
          <PwStatCardSkeleton />
          <PwStatCardSkeleton />
        </div>
      )}

      <div className="rounded-[var(--pw-radius-card)] border border-[var(--pw-border)] bg-[var(--pw-surface)] p-4 flex flex-wrap gap-3">
        <PwSkeleton className="h-10 flex-1 min-w-[200px] rounded-[var(--pw-radius-control)]" />
        <PwSkeleton className="h-10 w-36 rounded-[var(--pw-radius-control)]" />
        <PwSkeleton className="h-10 w-36 rounded-[var(--pw-radius-control)]" />
      </div>

      <div className="rounded-[var(--pw-radius-card)] border border-[var(--pw-border)] bg-[var(--pw-surface)] overflow-hidden">
        <PwTableSkeleton rows={rows} columns={columns} />
      </div>
    </div>
  )
}
