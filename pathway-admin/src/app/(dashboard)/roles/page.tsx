"use client"

import * as React from "react"
import Link from "next/link"
import {
  Check,
  Info,
  KeyRound,
  Lock,
  Shield,
  ShieldCheck,
  Users,
  X,
} from "lucide-react"
import { PwButton, PwStatusBadge } from "@/components/design-system"

interface PermissionRow {
  module: string
  category: string
  description: string
  superAdmin: boolean
  admin: boolean
  counsellor: boolean
  staff: boolean
}

/**
 * Mirrors actual enforcement in:
 * - middleware.ts & verify-owner.ts (ALLOWED_OWNER_ROLES = ['Super Admin', 'Admin'])
 * - PostgreSQL RLS public.is_crm_owner() (profiles.role IN ('Super Admin', 'Admin'))
 * - PostgreSQL trigger trg_prevent_profile_role_escalation (no client-side role edits)
 */
const ACTUAL_PERMISSION_MATRIX: PermissionRow[] = [
  {
    module: "Today Dashboard & Reports",
    category: "Analytics",
    description: "Operational metrics, pipeline breakdowns, financial totals, and CSV exports.",
    superAdmin: true,
    admin: true,
    counsellor: false,
    staff: false,
  },
  {
    module: "Leads, Students & Applications",
    category: "Core CRM",
    description: "View, create, edit, convert leads, manage 11 application stages, and local document vault.",
    superAdmin: true,
    admin: true,
    counsellor: false,
    staff: false,
  },
  {
    module: "Tasks & Counselling Appointments",
    category: "Workflow",
    description: "Schedule IST sessions, complete tasks, and manage follow-up reminders.",
    superAdmin: true,
    admin: true,
    counsellor: false,
    staff: false,
  },
  {
    module: "Payments & Invoices",
    category: "Finance",
    description: "Issue invoices, record payments, link legacy rows, and review overdue balances.",
    superAdmin: true,
    admin: true,
    counsellor: false,
    staff: false,
  },
  {
    module: "Education Updates & CMS",
    category: "Publishing",
    description: "Trigger official feed sync (/api/news/sync), edit titles/categories, and approve public items.",
    superAdmin: true,
    admin: true,
    counsellor: false,
    staff: false,
  },
  {
    module: "Settings, TOTP MFA & Data Retention",
    category: "Security",
    description: "Password-gated account settings, MFA enrollment, retention purge RPC, and privacy requests.",
    superAdmin: true,
    admin: true,
    counsellor: false,
    staff: false,
  },
  {
    module: "Audit Logs (Read & Append-Only)",
    category: "Governance",
    description: "Read and append operational logs. Update and delete are blocked by RLS for all roles.",
    superAdmin: true,
    admin: true,
    counsellor: false,
    staff: false,
  },
]

const ROLE_CARDS = [
  {
    role: "Super Admin",
    badge: "Owner Access",
    tone: "success" as const,
    icon: ShieldCheck,
    description:
      "Authorized owner role. Passes middleware ALLOWED_OWNER_ROLES and PostgreSQL is_crm_owner() RLS checks across all modules.",
  },
  {
    role: "Admin",
    badge: "Owner Access",
    tone: "success" as const,
    icon: Shield,
    description:
      "Authorized co-owner role. Shares identical CRM API, dashboard, and PostgreSQL is_crm_owner() RLS privileges with Super Admin.",
  },
  {
    role: "Counsellor",
    badge: "Blocked by Backend",
    tone: "danger" as const,
    icon: Users,
    description:
      "Not permitted in this owners-only deployment. Blocked at middleware login gate (/api returns 403) and by is_crm_owner() RLS.",
  },
  {
    role: "Staff",
    badge: "Blocked by Backend",
    tone: "danger" as const,
    icon: KeyRound,
    description:
      "Not permitted in this owners-only deployment. Blocked at middleware login gate (/api returns 403) and by is_crm_owner() RLS.",
  },
]

export default function RolesPermissionsPage() {
  const total = ACTUAL_PERMISSION_MATRIX.length
  const superAdminCount = ACTUAL_PERMISSION_MATRIX.filter((r) => r.superAdmin).length
  const adminCount = ACTUAL_PERMISSION_MATRIX.filter((r) => r.admin).length
  const counsellorCount = ACTUAL_PERMISSION_MATRIX.filter((r) => r.counsellor).length
  const staffCount = ACTUAL_PERMISSION_MATRIX.filter((r) => r.staff).length

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)]">
              Roles &amp; Permissions
            </h1>
            <PwStatusBadge status="Owners-Only Enforcement" tone="success" />
          </div>
          <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-0.5">
            Read-only reflection of server middleware, API checks, and PostgreSQL Row Level Security.
          </p>
        </div>

        <PwButton variant="secondary" size="sm" asChild>
          <Link href="/settings">Security Settings</Link>
        </PwButton>
      </div>

      {/* Policy Notice */}
      <div className="pw-liquid-card-opaque pw-liquid-no-lift p-4">
        <span className="pw-liquid-sheen" aria-hidden="true" />
        <div className="relative z-[3] flex items-start gap-3">
        <Info className="h-4 w-4 text-[#F4A261] shrink-0 mt-0.5" />
        <div className="text-[13px] text-[#C9B5A6] leading-relaxed">
          Access is enforced strictly on the backend for{" "}
          <strong className="text-[#FBF3EA]">Super Admin</strong> and{" "}
          <strong className="text-[#FBF3EA]">Admin</strong> accounts. Non-owner roles (
          <strong className="text-[#FBF3EA]">Counsellor</strong> and{" "}
          <strong className="text-[#FBF3EA]">Staff</strong>) have zero CRM or database
          privileges, and profile role changes are blocked by database trigger{" "}
          <code className="text-[12px] bg-[rgba(20,13,10,0.72)] px-1.5 py-0.5 rounded border border-[rgba(246,215,176,0.2)] text-[#F6D7B0]">
            trg_prevent_profile_role_escalation
          </code>
          .
        </div>
        </div>
      </div>

      {/* Role Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {ROLE_CARDS.map((info) => {
          const Icon = info.icon
          const count =
            info.role === "Super Admin"
              ? superAdminCount
              : info.role === "Admin"
              ? adminCount
              : info.role === "Counsellor"
              ? counsellorCount
              : staffCount

          return (
            <div
              key={info.role}
              className="pw-liquid-card p-5 overflow-hidden"
            >
              <span className="pw-liquid-sheen" aria-hidden="true" />
              <div className="relative z-[3] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="h-9 w-9 rounded-[12px] bg-[rgba(246,215,176,0.1)] border border-[rgba(246,215,176,0.22)] flex items-center justify-center text-[#F6D7B0]">
                  <Icon className="h-4 w-4" />
                </div>
                <PwStatusBadge status={info.badge} tone={info.tone} />
              </div>

              <div>
                <h2 className="text-[16px] font-bold text-[#FBF3EA]">{info.role}</h2>
                <p className="text-[12px] text-[#C9B5A6] mt-1 leading-relaxed">
                  {info.description}
                </p>
              </div>

              <div className="pt-2.5 border-t border-[rgba(246,215,176,0.14)] flex items-center justify-between text-[12px]">
                <span className="text-[#C9B5A6]">Backend Capabilities</span>
                <span className="tabular-nums font-bold text-[#F6D7B0]">
                  {count} / {total}
                </span>
              </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Accurate Read-Only Matrix */}
      <div className="pw-liquid-card-opaque pw-liquid-no-lift overflow-hidden">
        <span className="pw-liquid-sheen" aria-hidden="true" />
        <div className="relative z-[3]">
        <div className="px-6 py-4 border-b border-[rgba(246,215,176,0.14)] bg-[rgba(20,13,10,0.46)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-[15px] font-semibold text-[var(--pw-ink)] flex items-center gap-2">
              <Lock className="h-4 w-4 text-[var(--pw-orange)]" />
              Backend-Enforced Capability Matrix
            </h2>
            <p className="text-[12px] text-[var(--pw-ink-secondary)] mt-0.5">
              Reflects live server &amp; RLS behavior only. No client-side role overrides are permitted.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[rgba(246,215,176,0.14)] bg-[rgba(20,13,10,0.52)] text-[#C9B5A6] text-[12px] font-semibold">
                <th className="py-3 px-5">System Capability &amp; Scope</th>
                <th className="py-3 px-4 text-center">Super Admin</th>
                <th className="py-3 px-4 text-center">Admin</th>
                <th className="py-3 px-4 text-center">Counsellor</th>
                <th className="py-3 px-5 text-center">Staff</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(246,215,176,0.1)]">
              {ACTUAL_PERMISSION_MATRIX.map((row) => (
                <tr key={row.module} className="hover:bg-[rgba(246,215,176,0.06)]">
                  <td className="py-3.5 px-5">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[var(--pw-surface-subtle)] border border-[var(--pw-border)] text-[var(--pw-ink-secondary)] shrink-0">
                        {row.category}
                      </span>
                      <div>
                        <span className="font-semibold text-[var(--pw-ink)] block">{row.module}</span>
                        <span className="text-[12px] text-[var(--pw-ink-secondary)] block mt-0.5">
                          {row.description}
                        </span>
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-4 text-center">
                    <span
                      aria-label="Allowed"
                      className="inline-flex items-center justify-center h-7 w-7 rounded-full bg-[var(--pw-success-soft)] text-[var(--pw-success)] border border-[var(--pw-border)]"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  </td>

                  <td className="py-3.5 px-4 text-center">
                    <span
                      aria-label="Allowed"
                      className="inline-flex items-center justify-center h-7 w-7 rounded-full bg-[var(--pw-success-soft)] text-[var(--pw-success)] border border-[var(--pw-border)]"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  </td>

                  <td className="py-3.5 px-4 text-center">
                    <span
                      aria-label="Blocked"
                      className="inline-flex items-center justify-center h-7 w-7 rounded-full bg-[var(--pw-danger-soft)] text-[var(--pw-danger)] border border-[var(--pw-border)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </span>
                  </td>

                  <td className="py-3.5 px-5 text-center">
                    <span
                      aria-label="Blocked"
                      className="inline-flex items-center justify-center h-7 w-7 rounded-full bg-[var(--pw-danger-soft)] text-[var(--pw-danger)] border border-[var(--pw-border)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        </div>
      </div>
    </div>
  )
}
