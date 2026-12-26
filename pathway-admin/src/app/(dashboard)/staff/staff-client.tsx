"use client"

import * as React from "react"
import Link from "next/link"
import {
  CheckCircle2,
  FileText,
  GraduationCap,
  Mail,
  Phone,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react"
import type { StaffMember } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error"
import {
  PwButton,
  PwEmptyState,
  PwErrorState,
  PwInput,
  PwSelect,
  PwSkeleton,
  PwStatCard,
  PwStatCardSkeleton,
  PwStatusBadge,
} from "@/components/design-system"

export function StaffClientView() {
  const [staff, setStaff] = React.useState<StaffMember[]>([])
  const [loading, setLoading] = React.useState(true)
  const [fetchError, setFetchError] = React.useState<string | null>(null)
  const [search, setSearch] = React.useState("")
  const [roleFilter, setRoleFilter] = React.useState("ALL")

  const loadStaff = React.useCallback(async () => {
    setFetchError(null)
    try {
      const supabase = createClient()
      const [profilesRes, leadsRes, studentsRes, appsRes, tasksRes] = await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: true }),
        supabase.from("leads").select("assigned_counsellor"),
        supabase.from("students").select("assigned_counsellor"),
        supabase.from("applications").select("assigned_counsellor"),
        supabase.from("tasks").select("assigned_to, status"),
      ])

      const firstErr =
        profilesRes.error || leadsRes.error || studentsRes.error || appsRes.error || tasksRes.error
      if (firstErr) {
        setFetchError(toFriendlyErrorMessage(firstErr, "Unable to load team directory right now."))
        return
      }

      if (profilesRes.data) {
        const mapped: StaffMember[] = profilesRes.data.map((p) => {
          const name = p.full_name || p.email || "Team Member"
          const initials = name
            .split(" ")
            .map((w: string) => w[0])
            .join("")
            .slice(0, 2)
            .toUpperCase()
          return {
            id: p.id,
            name,
            avatar: initials || "TM",
            email: p.email || "",
            phone: p.phone || "",
            role: (p.role as StaffMember["role"]) || "Admin",
            department: p.department || "Management",
            status: "Active",
            assignedLeads: (leadsRes.data || []).filter((l) => l.assigned_counsellor === p.id)
              .length,
            assignedStudents: (studentsRes.data || []).filter(
              (s) => s.assigned_counsellor === p.id
            ).length,
            pendingFollowups: (tasksRes.data || []).filter(
              (t) => t.assigned_to === p.id && t.status !== "completed"
            ).length,
            applications: (appsRes.data || []).filter((a) => a.assigned_counsellor === p.id)
              .length,
            completedTasks: (tasksRes.data || []).filter(
              (t) => t.assigned_to === p.id && t.status === "completed"
            ).length,
          }
        })
        setStaff(mapped)
      }
    } catch (err) {
      setFetchError(toFriendlyErrorMessage(err, "Unable to load team directory right now."))
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    loadStaff()
  }, [loadStaff])

  const filteredStaff = React.useMemo(() => {
    const q = search.toLowerCase().trim()
    return staff.filter((s) => {
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q)

      const matchRole = roleFilter === "ALL" || s.role === roleFilter
      return matchSearch && matchRole
    })
  }, [staff, search, roleFilter])

  const totalLeads = staff.reduce((acc, s) => acc + (s.assignedLeads || 0), 0)
  const totalStudents = staff.reduce((acc, s) => acc + (s.assignedStudents || 0), 0)
  const totalApps = staff.reduce((acc, s) => acc + (s.applications || 0), 0)
  const totalTasks = staff.reduce((acc, s) => acc + (s.completedTasks || 0), 0)

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)]">
            Team &amp; Ownership
          </h1>
          <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-0.5">
            Live workload attribution for authorized CRM accounts in Supabase.
          </p>
        </div>

        <PwButton variant="secondary" size="sm" asChild>
          <Link href="/roles">
            <ShieldCheck className="h-4 w-4" /> View Backend Roles
          </Link>
        </PwButton>
      </div>

      {/* KPI Cards */}
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <PwStatCardSkeleton />
          <PwStatCardSkeleton />
          <PwStatCardSkeleton />
          <PwStatCardSkeleton />
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <PwStatCard
            title="Assigned Leads"
            value={totalLeads}
            subtitle={`Across ${staff.length} profile${staff.length === 1 ? "" : "s"}`}
            icon={Users}
          />
          <PwStatCard
            title="Assigned Students"
            value={totalStudents}
            subtitle="Active student profiles"
            icon={GraduationCap}
          />
          <PwStatCard
            title="Managed Applications"
            value={totalApps}
            subtitle="Linked admission files"
            icon={FileText}
          />
          <PwStatCard
            title="Completed Tasks"
            value={totalTasks}
            subtitle="Resolved action items"
            icon={CheckCircle2}
          />
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="rounded-[18px] bg-[var(--pw-surface)] border border-[var(--pw-border)] shadow-[var(--pw-shadow-card)] p-4">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex-1 min-w-0">
            <PwInput
              aria-label="Search team profiles"
              placeholder="Search by name, email, role, or department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>
          <div className="flex items-center gap-2">
            <div className="w-full sm:w-44">
              <PwSelect
                aria-label="Filter by role"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
              >
                <option value="ALL">All Roles</option>
                <option value="Super Admin">Super Admin</option>
                <option value="Admin">Admin</option>
              </PwSelect>
            </div>
            {(search !== "" || roleFilter !== "ALL") && (
              <PwButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("")
                  setRoleFilter("ALL")
                }}
              >
                Clear filters
              </PwButton>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      {fetchError ? (
        <PwErrorState title="Could not load team directory" message={fetchError} onRetry={loadStaff} />
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <PwSkeleton className="h-56 rounded-[18px]" />
          <PwSkeleton className="h-56 rounded-[18px]" />
        </div>
      ) : staff.length === 0 ? (
        <PwEmptyState
          icon={Users}
          title="No profiles recorded yet"
          description="Registered owner profiles appear here once added via Supabase Authentication."
        />
      ) : filteredStaff.length === 0 ? (
        <PwEmptyState
          icon={Search}
          title="No profiles match your filters"
          description="Clear search or role filters to view team members."
          actionLabel="Clear filters"
          onAction={() => {
            setSearch("")
            setRoleFilter("ALL")
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredStaff.map((s) => (
            <div
              key={s.id}
              className="rounded-[18px] border border-[var(--pw-border)] bg-[var(--pw-surface)] shadow-[var(--pw-shadow-card)] p-6 space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-12 w-12 rounded-[14px] bg-[var(--pw-orange-soft)] border border-[var(--pw-border)] flex items-center justify-center font-bold text-[15px] text-[var(--pw-orange-ink)] shrink-0">
                    {s.avatar}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[16px] font-bold text-[var(--pw-ink)] truncate">{s.name}</h2>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <PwStatusBadge status={s.role} tone="info" />
                      <span className="text-[12px] text-[var(--pw-ink-muted)]">
                        {s.department}
                      </span>
                    </div>
                  </div>
                </div>
                <PwStatusBadge status="Active" tone="success" />
              </div>

              {(s.email || s.phone) && (
                <div className="p-3 rounded-[14px] bg-[var(--pw-surface-subtle)] border border-[var(--pw-border)] grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12px]">
                  {s.email && (
                    <a
                      href={`mailto:${s.email}`}
                      className="flex items-center gap-2 text-[var(--pw-ink-secondary)] hover:text-[var(--pw-ink)] truncate"
                    >
                      <Mail className="h-3.5 w-3.5 text-[var(--pw-orange)] shrink-0" />
                      <span className="truncate">{s.email}</span>
                    </a>
                  )}
                  {s.phone && (
                    <a
                      href={`tel:${s.phone}`}
                      className="flex items-center gap-2 text-[var(--pw-ink-secondary)] hover:text-[var(--pw-ink)] truncate tabular-nums"
                    >
                      <Phone className="h-3.5 w-3.5 text-[var(--pw-success)] shrink-0" />
                      <span className="truncate">{s.phone}</span>
                    </a>
                  )}
                </div>
              )}

              <div className="grid grid-cols-4 gap-2 text-center text-[12px] tabular-nums">
                <div className="p-2.5 rounded-[12px] bg-[var(--pw-surface-subtle)] border border-[var(--pw-border)]">
                  <p className="text-[11px] text-[var(--pw-ink-muted)]">Leads</p>
                  <p className="text-[16px] font-bold text-[var(--pw-ink)] mt-0.5">
                    {s.assignedLeads}
                  </p>
                </div>
                <div className="p-2.5 rounded-[12px] bg-[var(--pw-surface-subtle)] border border-[var(--pw-border)]">
                  <p className="text-[11px] text-[var(--pw-ink-muted)]">Students</p>
                  <p className="text-[16px] font-bold text-[var(--pw-success)] mt-0.5">
                    {s.assignedStudents}
                  </p>
                </div>
                <div className="p-2.5 rounded-[12px] bg-[var(--pw-surface-subtle)] border border-[var(--pw-border)]">
                  <p className="text-[11px] text-[var(--pw-ink-muted)]">Apps</p>
                  <p className="text-[16px] font-bold text-[var(--pw-ink)] mt-0.5">
                    {s.applications}
                  </p>
                </div>
                <div className="p-2.5 rounded-[12px] bg-[var(--pw-surface-subtle)] border border-[var(--pw-border)]">
                  <p className="text-[11px] text-[var(--pw-ink-muted)]">Done</p>
                  <p className="text-[16px] font-bold text-[var(--pw-ink)] mt-0.5">
                    {s.completedTasks}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
