"use client"

import * as React from "react"
import { ArrowDown, ArrowUp, ArrowUpDown, RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type SortDirection = "asc" | "desc"

export interface SortState<K extends string = string> {
  key: K
  direction: SortDirection
}

export function toggleSort<K extends string>(
  current: SortState<K>,
  key: K
): SortState<K> {
  if (current.key === key) {
    return { key, direction: current.direction === "asc" ? "desc" : "asc" }
  }
  return { key, direction: "asc" }
}

interface SortableHeadProps {
  label: string
  active: boolean
  direction?: SortDirection
  onSort: () => void
  className?: string
  align?: "left" | "right"
}

export function SortableHead({
  label,
  active,
  direction = "asc",
  onSort,
  className,
  align = "left",
}: SortableHeadProps) {
  return (
    <th
      aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}
      className={cn(
        "py-3 px-3 text-[12px] font-semibold text-[var(--ds-text-secondary)] whitespace-nowrap select-none",
        align === "right" && "text-right",
        className
      )}
    >
      <button
        type="button"
        onClick={onSort}
        className={cn(
          "inline-flex items-center gap-1 rounded-[4px] px-1 py-0.5 -mx-1 hover:text-[var(--ds-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)]",
          active && "text-[var(--ds-text)]"
        )}
      >
        <span>{label}</span>
        {active ? (
          direction === "asc" ? (
            <ArrowUp className="h-3.5 w-3.5 text-[var(--ds-accent)] shrink-0" />
          ) : (
            <ArrowDown className="h-3.5 w-3.5 text-[var(--ds-accent)] shrink-0" />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-50 shrink-0" />
        )}
      </button>
    </th>
  )
}

interface ClearFiltersButtonProps {
  visible: boolean
  onClear: () => void
}

export function ClearFiltersButton({ visible, onClear }: ClearFiltersButtonProps) {
  if (!visible) return null
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={onClear}
      className="h-9 px-2.5 text-[12px] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] shrink-0"
    >
      <RotateCcw className="h-3.5 w-3.5 mr-1" />
      Clear filters
    </Button>
  )
}

interface ListPaginationProps {
  page: number
  pageSize: number
  totalItems: number
  onPageChange: (nextPage: number) => void
}

export function ListPagination({
  page,
  pageSize,
  totalItems,
  onPageChange,
}: ListPaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1
  const end = Math.min(totalItems, safePage * pageSize)

  if (totalItems === 0) return null

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 border-t border-[var(--ds-border)] bg-[var(--ds-surface)] text-[12px] text-[var(--ds-text-secondary)]">
      <span className="tabular-nums">
        Showing {start}–{end} of {totalItems}
      </span>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
        >
          Previous
        </Button>
        <span className="tabular-nums px-1 text-[var(--ds-text)] font-medium">
          Page {safePage} of {totalPages}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  )
}
