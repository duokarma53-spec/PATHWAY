"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

export type PwBadgeTone = "success" | "warning" | "danger" | "orange" | "info" | "neutral"

const TONE_MAP: Record<string, PwBadgeTone> = {
  // Completed / Positive
  Approved: "success",
  Paid: "success",
  Completed: "success",
  "Visa Approved": "success",
  Enrolled: "success",
  "Unconditional Offer": "success",
  "Deposit Paid": "success",
  "Converted to Student": "success",
  Active: "success",
  Verified: "success",
  // Pending / Attention
  New: "orange",
  "Documents Pending": "warning",
  Requested: "warning",
  "Deposit Pending": "warning",
  Partial: "warning",
  Pending: "warning",
  Scheduled: "warning",
  Overdue: "danger",
  Rejected: "danger",
  Lost: "danger",
  "Not Interested": "danger",
  "No Show": "danger",
  Cancelled: "neutral",
  // In Progress
  Contacted: "info",
  "Counselling Scheduled": "info",
  "Counselling Completed": "info",
  Interested: "info",
  "Application Started": "info",
  "Application Submitted": "info",
  "Under Review": "info",
  "Conditional Offer": "info",
  "Visa Processing": "info",
  "In Progress": "info",
}

const TONE_STYLES: Record<PwBadgeTone, { dot: string; badge: string }> = {
  success: {
    dot: "bg-[var(--pw-success)]",
    badge: "bg-[var(--pw-surface)] border-[var(--pw-border)] text-[var(--pw-ink)]",
  },
  warning: {
    dot: "bg-[var(--pw-warning)]",
    badge: "bg-[var(--pw-surface)] border-[var(--pw-border)] text-[var(--pw-ink)]",
  },
  danger: {
    dot: "bg-[var(--pw-danger)]",
    badge: "bg-[var(--pw-danger-soft)] border-[var(--pw-border)] text-[var(--pw-danger)]",
  },
  orange: {
    dot: "bg-[var(--pw-orange)]",
    badge: "bg-[var(--pw-orange-soft)] border-[var(--pw-border)] text-[var(--pw-ink)]",
  },
  info: {
    dot: "bg-[var(--pw-info)]",
    badge: "bg-[var(--pw-surface)] border-[var(--pw-border)] text-[var(--pw-ink)]",
  },
  neutral: {
    dot: "bg-[var(--pw-ink-muted)]",
    badge: "bg-[var(--pw-surface-subtle)] border-[var(--pw-border)] text-[var(--pw-ink-secondary)]",
  },
}

export interface PwStatusBadgeProps {
  status: string
  tone?: PwBadgeTone
  className?: string
}

export function PwStatusBadge({ status, tone, className }: PwStatusBadgeProps) {
  const resolvedTone = tone || TONE_MAP[status] || "neutral"
  const style = TONE_STYLES[resolvedTone]

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-[9999px] border px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap",
        style.badge,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", style.dot)} aria-hidden="true" />
      <span>{status}</span>
    </span>
  )
}
