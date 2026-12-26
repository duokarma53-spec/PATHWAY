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
    dot: "bg-[#3B8E3A]",
    badge: "bg-[#59AD58]/16 border-[#59AD58]/32 text-[#256D24]",
  },
  warning: {
    dot: "bg-[#B5761D]",
    badge: "bg-[#D8A65E]/20 border-[#D8A65E]/40 text-[#8B5912]",
  },
  danger: {
    dot: "bg-[#C84979]",
    badge: "bg-[#C84979]/16 border-[#C84979]/34 text-[#9B2753]",
  },
  orange: {
    dot: "bg-[#E99445]",
    badge: "bg-[#E99445]/18 border-[#E99445]/38 text-[#B45D14]",
  },
  info: {
    dot: "bg-[#2876C5]",
    badge: "bg-[#2876C5]/14 border-[#2876C5]/30 text-[#1E5B9A]",
  },
  neutral: {
    dot: "bg-[#8F8270]",
    badge: "bg-[#8F8270]/14 border-[#8F8270]/28 text-[#585651]",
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
