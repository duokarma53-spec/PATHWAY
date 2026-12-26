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
    dot: "bg-[#58B987]",
    badge: "bg-[rgba(88,185,135,0.14)] border-[rgba(88,185,135,0.28)] text-[#8CE0B4]",
  },
  warning: {
    dot: "bg-[#F2B05E]",
    badge: "bg-[rgba(242,176,94,0.14)] border-[rgba(242,176,94,0.28)] text-[#F7CA8C]",
  },
  danger: {
    dot: "bg-[#F07167]",
    badge: "bg-[rgba(240,113,103,0.15)] border-[rgba(240,113,103,0.34)] text-[#F99E96]",
  },
  orange: {
    dot: "bg-[#F28A35]",
    badge: "bg-[rgba(242,138,53,0.16)] border-[rgba(242,138,53,0.36)] text-[#F7B67B]",
  },
  info: {
    dot: "bg-[#A6754B]",
    badge: "bg-[rgba(166,117,75,0.18)] border-[rgba(166,117,75,0.34)] text-[#E2C6AE]",
  },
  neutral: {
    dot: "bg-[#B9A99D]",
    badge: "bg-[rgba(245,238,231,0.06)] border-[rgba(245,238,231,0.14)] text-[#B9A99D]",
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
