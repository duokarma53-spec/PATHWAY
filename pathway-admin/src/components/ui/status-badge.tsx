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
  let tone = "border-[#8F8270]/28 bg-[#8F8270]/14 text-[#585651]"

  switch (status) {
    case "New":
    case "Documents Pending":
    case "Requested":
    case "Deposit Pending":
    case "Partial":
    case "Scheduled":
      tone = "border-[#D8A65E]/40 bg-[#D8A65E]/20 text-[#8B5912]"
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
      tone = "border-[#E99445]/38 bg-[#E99445]/18 text-[#B45D14]"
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
      tone = "border-[#59AD58]/32 bg-[#59AD58]/16 text-[#256D24]"
      break

    case "Not Interested":
    case "Lost":
    case "Rejected":
    case "Overdue":
    case "Cancelled":
    case "No-Show":
      tone = "border-[#C84979]/34 bg-[#C84979]/16 text-[#9B2753]"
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
  let tone = "border-[#8F8270]/28 bg-[#8F8270]/14 text-[#585651]"

  switch (priority) {
    case "Urgent":
      tone = "border-[#C84979]/34 bg-[#C84979]/16 text-[#9B2753]"
      break
    case "High":
      tone = "border-[#D8A65E]/40 bg-[#D8A65E]/20 text-[#8B5912]"
      break
    case "Medium":
      tone = "border-[#E99445]/38 bg-[#E99445]/18 text-[#B45D14]"
      break
    case "Low":
      tone = "border-[#8F8270]/28 bg-[#8F8270]/14 text-[#585651]"
      break
  }

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap",
        tone,
        className
      )}
    >
      {priority}
    </span>
  )
}
