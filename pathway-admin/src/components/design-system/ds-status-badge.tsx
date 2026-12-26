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
    dot: "bg-[#F4A261]",
    badge: "bg-[rgba(244,162,97,0.16)] border-[rgba(244,162,97,0.34)] text-[#F6D7B0]",
  },
  warning: {
    dot: "bg-[#F6D7B0]",
    badge: "bg-[rgba(246,215,176,0.14)] border-[rgba(246,215,176,0.3)] text-[#FBF3EA]",
  },
  danger: {
    dot: "bg-[#E8742C]",
    badge: "bg-[rgba(194,83,28,0.28)] border-[rgba(232,116,44,0.45)] text-[#F6D7B0]",
  },
  orange: {
    dot: "bg-[#140D0A]",
    badge: "bg-[linear-gradient(135deg,#F6D7B0_0%,#F4A261_100%)] border-[rgba(251,243,234,0.5)] text-[#140D0A] font-semibold",
  },
  info: {
    dot: "bg-[#F6D7B0]",
    badge: "bg-[rgba(140,63,29,0.26)] border-[rgba(246,215,176,0.24)] text-[#FBF3EA]",
  },
  neutral: {
    dot: "bg-[#C9B5A6]",
    badge: "bg-[rgba(20,13,10,0.58)] border-[rgba(246,215,176,0.18)] text-[#C9B5A6]",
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
