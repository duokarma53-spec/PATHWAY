import * as React from "react"
import { cn } from "@/lib/utils"

export type LeadStatus =
  | "New"
  | "Contacted"
  | "Counselling Scheduled"
  | "Counselling Completed"
  | "Interested"
  | "Application Started"
  | "Converted to Student"
  | "Not Interested"
  | "Lost"

export type StudentStatus =
  | "Prospect"
  | "Counselling"
  | "Application"
  | "Offer Received"
  | "Deposit Paid"
  | "Visa Processing"
  | "Visa Approved"
  | "Enrolled"
  | "Completed"
  | "Lost"

export type ApplicationStatus =
  | "Shortlisted"
  | "Documents Pending"
  | "Ready to Apply"
  | "Application Submitted"
  | "Under Review"
  | "Conditional Offer"
  | "Unconditional Offer"
  | "Rejected"
  | "Deposit Pending"
  | "Deposit Paid"
  | "Visa Processing"
  | "Completed"

export type DocumentStatus =
  | "Not Submitted"
  | "Requested"
  | "Uploaded"
  | "Under Review"
  | "Approved"
  | "Rejected"

export type PriorityLevel = "Low" | "Medium" | "High" | "Urgent"

interface StatusBadgeProps {
  status: string
  className?: string
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  let tone = "border-[var(--ds-border)] bg-[var(--ds-bg)] text-[var(--ds-text-secondary)]"

  switch (status) {
    case "New":
    case "Documents Pending":
    case "Requested":
    case "Deposit Pending":
    case "Partial":
    case "Scheduled":
      tone = "border-[var(--ds-border)] bg-[var(--ds-warning-subtle)] text-[var(--ds-warning)]"
      break

    case "Contacted":
    case "Counselling Scheduled":
    case "Counselling":
    case "Counselling Completed":
    case "Interested":
    case "Ready to Apply":
    case "Shortlisted":
    case "Application Started":
    case "Application":
    case "Application Submitted":
    case "Under Review":
    case "Uploaded":
    case "Conditional Offer":
    case "Visa Processing":
      tone = "border-[var(--ds-border)] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)]"
      break

    case "Offer Received":
    case "Unconditional Offer":
    case "Deposit Paid":
    case "Visa Approved":
    case "Enrolled":
    case "Completed":
    case "Approved":
    case "Paid":
    case "Converted to Student":
      tone = "border-[var(--ds-border)] bg-[var(--ds-success-subtle)] text-[var(--ds-success)]"
      break

    case "Not Interested":
    case "Lost":
    case "Rejected":
    case "Overdue":
    case "Cancelled":
    case "No-Show":
      tone = "border-[var(--ds-border)] bg-[var(--ds-danger-subtle)] text-[var(--ds-danger)]"
      break
  }

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[9999px] border px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap tabular-nums",
        tone,
        className
      )}
    >
      {status}
    </span>
  )
}

export function PriorityBadge({
  priority,
  className,
}: {
  priority: PriorityLevel | string
  className?: string
}) {
  let tone = "border-[var(--ds-border)] bg-[var(--ds-bg)] text-[var(--ds-text-secondary)]"

  switch (priority) {
    case "Urgent":
      tone = "border-[var(--ds-border)] bg-[var(--ds-danger-subtle)] text-[var(--ds-danger)]"
      break
    case "High":
      tone = "border-[var(--ds-border)] bg-[var(--ds-warning-subtle)] text-[var(--ds-warning)]"
      break
    case "Medium":
      tone = "border-[var(--ds-border)] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)]"
      break
    case "Low":
      tone = "border-[var(--ds-border)] bg-[var(--ds-bg)] text-[var(--ds-text-secondary)]"
      break
  }

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-[4px] border px-2 py-0.5 text-[12px] font-medium whitespace-nowrap",
        tone,
        className
      )}
    >
      {priority}
    </span>
  )
}
