"use client"

import * as React from "react"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { PwButton } from "./ds-button"
import { PwTableSkeleton } from "./ds-skeleton"
import { PwEmptyState } from "./ds-empty-state"
import { PwErrorState } from "./ds-error-state"

export interface PwColumn<T> {
  key: string
  header: string
  align?: "left" | "right" | "center"
  sortable?: boolean
  sortValue?: (row: T) => string | number
  cell: (row: T) => React.ReactNode
  className?: string
}

export interface PwDataTableProps<T> {
  title?: string
  subtitle?: string
  toolbar?: React.ReactNode
  columns: PwColumn<T>[]
  data: T[]
  getRowId: (row: T) => string
  loading?: boolean
  error?: string | null
  onRetry?: () => void
  emptyTitle?: string
  emptyDescription?: string
  emptyActionLabel?: string
  onEmptyAction?: () => void
  pageSize?: number
  onRowClick?: (row: T) => void
  className?: string
}

export function PwDataTable<T>({
  title,
  subtitle,
  toolbar,
  columns,
  data,
  getRowId,
  loading = false,
  error = null,
  onRetry,
  emptyTitle = "No records found",
  emptyDescription = "Matching entries will appear here once created.",
  emptyActionLabel,
  onEmptyAction,
  pageSize = 8,
  onRowClick,
  className,
}: PwDataTableProps<T>) {
  const [sortKey, setSortKey] = React.useState<string | null>(null)
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("asc")
  const [page, setPage] = React.useState(1)

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"))
    } else {
      setSortKey(key)
      setSortDir("asc")
    }
    setPage(1)
  }

  const sortedData = React.useMemo(() => {
    if (!sortKey) return data
    const col = columns.find((c) => c.key === sortKey)
    if (!col || !col.sortValue) return data
    const getter = col.sortValue
    const factor = sortDir === "asc" ? 1 : -1
    return [...data].sort((a, b) => {
      const av = getter(a)
      const bv = getter(b)
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * factor
      return String(av).localeCompare(String(bv)) * factor
    })
  }, [data, columns, sortKey, sortDir])

  const totalPages = Math.max(1, Math.ceil(sortedData.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pagedRows = sortedData.slice((safePage - 1) * pageSize, safePage * pageSize)

  return (
    <div
      className={cn(
        "gymos-table overflow-hidden",
        className
      )}
    >
      <div className="relative z-[3]">
      {(title || subtitle || toolbar) && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-6 py-4 border-b border-[#8F8270]/20">
          <div className="min-w-0">
            {title && (
              <h3 className="font-display text-[16px] font-bold text-[#33312E] break-words [overflow-wrap:anywhere]">{title}</h3>
            )}
            {subtitle && (
              <p className="text-[12px] text-[#77736C] mt-0.5 break-words [overflow-wrap:anywhere]">
                {subtitle}
              </p>
            )}
          </div>
          {toolbar && <div className="flex flex-wrap items-center gap-2 shrink-0">{toolbar}</div>}
        </div>
      )}

      {loading ? (
        <PwTableSkeleton rows={5} columns={Math.min(columns.length, 6)} />
      ) : error ? (
        <div className="p-5">
          <PwErrorState message={error} onRetry={onRetry} />
        </div>
      ) : sortedData.length === 0 ? (
        <div className="p-5">
          <PwEmptyState
            title={emptyTitle}
            description={emptyDescription}
            actionLabel={emptyActionLabel}
            onAction={onEmptyAction}
            className="border-0 shadow-none bg-transparent py-10"
          />
        </div>
      ) : (
        <>
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse text-[13.5px] tabular-nums">
              <thead>
                <tr className="border-b border-[#8F8270]/20 text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#77736C]">
                  {columns.map((col) => {
                    const isSorted = sortKey === col.key
                    return (
                      <th
                        key={col.key}
                        className={cn(
                          "py-3 px-4 whitespace-nowrap",
                          col.align === "right" && "text-right",
                          col.align === "center" && "text-center",
                          col.className
                        )}
                      >
                        {col.sortable && col.sortValue ? (
                          <button
                            type="button"
                            onClick={() => handleSort(col.key)}
                            className="inline-flex items-center gap-1.5 hover:text-[#33312E] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445] rounded-[6px]"
                          >
                            <span>{col.header}</span>
                            {isSorted ? (
                              sortDir === "asc" ? (
                                <ArrowUp className="h-3.5 w-3.5 text-[#E99445]" aria-hidden="true" />
                              ) : (
                                <ArrowDown className="h-3.5 w-3.5 text-[#E99445]" aria-hidden="true" />
                              )
                            ) : (
                              <ArrowUpDown className="h-3.5 w-3.5 opacity-45" aria-hidden="true" />
                            )}
                          </button>
                        ) : (
                          col.header
                        )}
                      </th>
                    )
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#8F8270]/15">
                {pagedRows.map((row) => (
                  <tr
                    key={getRowId(row)}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={cn(
                      "transition-colors",
                      onRowClick
                        ? "hover:bg-white/45 cursor-pointer"
                        : "hover:bg-white/30"
                    )}
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          "py-3.5 px-4 text-[#33312E] align-middle",
                          col.align === "right" && "text-right",
                          col.align === "center" && "text-center",
                          col.className
                        )}
                      >
                        {col.cell(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {sortedData.length > pageSize && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 border-t border-[#8F8270]/20 bg-white/25 text-[12px] text-[#77736C]">
              <span className="tabular-nums">
                Showing {(safePage - 1) * pageSize + 1}–
                {Math.min(safePage * pageSize, sortedData.length)} of {sortedData.length}
              </span>
              <div className="flex items-center gap-1.5">
                <PwButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Prev</span>
                </PwButton>
                <span className="px-2 font-medium text-[#33312E] tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <PwButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Next page"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </PwButton>
              </div>
            </div>
          )}
        </>
      )}
      </div>
    </div>
  )
}
