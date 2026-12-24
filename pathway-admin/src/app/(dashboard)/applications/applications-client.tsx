"use client"

import * as React from "react"
import Link from "next/link"
import { NativeSelect } from "@/components/ui/select"
import {
  Kanban,
  Table as TableIcon,
  Search,
  ArrowRight,
  ArrowLeft,
  Download,
  Trash2,
  FileText,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { StatusBadge, type ApplicationStatus } from "@/components/ui/status-badge"
import { EmptyState } from "@/components/ui/empty-state"
import {
  ClearFiltersButton,
  ListPagination,
  SortableHead,
  SortState,
  toggleSort,
} from "@/components/ui/data-table-controls"
import type { Application } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import { toast } from "sonner"

const DB_STAGE_TO_UI: Record<string, ApplicationStatus> = {
  university_shortlisted: "Shortlisted",
  documents_pending: "Documents Pending",
  ready_to_apply: "Ready to Apply",
  application_submitted: "Application Submitted",
  under_university_review: "Under Review",
  conditional_offer_received: "Conditional Offer",
  unconditional_offer_received: "Unconditional Offer",
  deposit_pending: "Deposit Pending",
  fee_deposit_paid: "Deposit Paid",
  cas_i20_issued: "Visa Processing",
  visa_applied: "Visa Processing",
  visa_approved_enrolled: "Completed",
  rejected: "Rejected",
  withdrawn: "Rejected",
}

const UI_STAGE_TO_DB: Record<ApplicationStatus, string> = {
  Shortlisted: "university_shortlisted",
  "Documents Pending": "documents_pending",
  "Ready to Apply": "ready_to_apply",
  "Application Submitted": "application_submitted",
  "Under Review": "under_university_review",
  "Conditional Offer": "conditional_offer_received",
  "Unconditional Offer": "unconditional_offer_received",
  "Deposit Pending": "deposit_pending",
  "Deposit Paid": "fee_deposit_paid",
  "Visa Processing": "visa_applied",
  Completed: "visa_approved_enrolled",
  Rejected: "rejected",
}

const PROGRESSIVE_STAGES: ApplicationStatus[] = [
  "Shortlisted",
  "Documents Pending",
  "Ready to Apply",
  "Application Submitted",
  "Under Review",
  "Conditional Offer",
  "Unconditional Offer",
  "Deposit Pending",
  "Deposit Paid",
  "Visa Processing",
  "Completed",
]

const ALL_STAGES: ApplicationStatus[] = [...PROGRESSIVE_STAGES, "Rejected"]

const STAGE_NEXT_ACTION: Record<ApplicationStatus, string> = {
  Shortlisted: "Collect required documents",
  "Documents Pending": "Follow up on missing documents",
  "Ready to Apply": "Submit online application",
  "Application Submitted": "Confirm university receipt",
  "Under Review": "Track admission decision",
  "Conditional Offer": "Clear offer conditions",
  "Unconditional Offer": "Confirm fee deposit",
  "Deposit Pending": "Collect tuition deposit",
  "Deposit Paid": "Request CAS / I-20 & apply visa",
  "Visa Processing": "Track embassy decision",
  Completed: "Enrolment complete",
  Rejected: "Review alternate universities",
}

const BOARD_GROUPS: {
  id: string
  title: string
  stages: ApplicationStatus[]
}[] = [
  {
    id: "preparation",
    title: "Preparation",
    stages: ["Shortlisted", "Documents Pending", "Ready to Apply"],
  },
  {
    id: "review",
    title: "Review and submission",
    stages: ["Application Submitted", "Under Review"],
  },
  {
    id: "offer",
    title: "Offer",
    stages: ["Conditional Offer", "Unconditional Offer", "Rejected"],
  },
  {
    id: "deposit-visa",
    title: "Deposit and visa",
    stages: ["Deposit Pending", "Deposit Paid", "Visa Processing", "Completed"],
  },
]

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapDbApp(row: any): Application {
  const studentName = row.students
    ? `${row.students.first_name || ""} ${row.students.last_name || ""}`.trim()
    : "Student"
  return {
    id: row.id,
    applicationCode: row.application_ref || `APP-${String(row.id || "").slice(0, 6).toUpperCase()}`,
    studentId: row.student_id || "",
    studentName,
    university: row.universities?.name || "University",
    country: row.universities?.country || "Study Abroad",
    course: row.course_name || "Degree Program",
    intake: row.intake_term || "Upcoming",
    counsellor: row.profiles?.full_name || "Owner",
    applicationDate: row.submission_date || "",
    deadline: row.deadline || "Rolling",
    status: DB_STAGE_TO_UI[row.status] || "Shortlisted",
    offerStatus:
      row.offer_status === "conditional"
        ? "Conditional"
        : row.offer_status === "unconditional"
        ? "Unconditional"
        : row.offer_status === "declined"
        ? "Declined"
        : "Pending",
    depositStatus:
      row.deposit_status === "paid"
        ? "Paid"
        : row.deposit_status === "pending"
        ? "Pending"
        : "Not Required",
    visaStatus:
      row.visa_status === "granted"
        ? "Granted"
        : row.visa_status === "in_process"
        ? "In Process"
        : row.visa_status === "refused"
        ? "Refused"
        : "Not Started",
    fees: row.tuition_fee || "—",
  }
}

function getStageBadgeText(status: ApplicationStatus): string {
  const idx = PROGRESSIVE_STAGES.indexOf(status)
  if (idx === -1) return "Rejected"
  return `${idx + 1}/11`
}

type AppSortKey =
  | "studentName"
  | "university"
  | "course"
  | "country"
  | "status"
  | "deadline"
  | "counsellor"

const PAGE_SIZE = 15

export function ApplicationsClientView() {
  const [applications, setApplications] = React.useState<Application[]>([])
  const [loading, setLoading] = React.useState(true)
  const [viewMode, setViewMode] = React.useState<"table" | "board">("table")
  const [search, setSearch] = React.useState("")
  const [countryFilter, setCountryFilter] = React.useState("ALL")
  const [stageFilter, setStageFilter] = React.useState("ALL")
  const [counsellorFilter, setCounsellorFilter] = React.useState("ALL")
  const [sort, setSort] = React.useState<SortState<AppSortKey>>({
    key: "studentName",
    direction: "asc",
  })
  const [page, setPage] = React.useState(1)

  const fetchApplications = React.useCallback(async () => {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("applications")
        .select("*, students(first_name, last_name), universities(name, country), profiles(full_name)")
        .order("created_at", { ascending: false })
      if (error) {
        toast.error("Failed to load applications: " + error.message)
        return
      }
      if (data) {
        setApplications(data.map(mapDbApp))
      }
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchApplications()
    const supabase = createClient()
    const channel = supabase
      .channel("applications-live-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "applications" }, () =>
        fetchApplications()
      )
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchApplications])

  React.useEffect(() => {
    setPage(1)
  }, [search, countryFilter, stageFilter, counsellorFilter, sort])

  const countries = React.useMemo(
    () => Array.from(new Set(applications.map((a) => a.country).filter(Boolean))).sort(),
    [applications]
  )
  const counsellors = React.useMemo(
    () => Array.from(new Set(applications.map((a) => a.counsellor).filter(Boolean))).sort(),
    [applications]
  )

  const hasActiveFilters =
    search !== "" || countryFilter !== "ALL" || stageFilter !== "ALL" || counsellorFilter !== "ALL"

  const clearFilters = () => {
    setSearch("")
    setCountryFilter("ALL")
    setStageFilter("ALL")
    setCounsellorFilter("ALL")
  }

  const filteredApps = React.useMemo(() => {
    const q = search.toLowerCase().trim()
    const list = applications.filter((app) => {
      const matchSearch =
        !q ||
        app.university.toLowerCase().includes(q) ||
        app.studentName.toLowerCase().includes(q) ||
        app.course.toLowerCase().includes(q) ||
        app.applicationCode.toLowerCase().includes(q)
      const matchCountry = countryFilter === "ALL" || app.country === countryFilter
      const matchStage = stageFilter === "ALL" || app.status === stageFilter
      const matchCounsellor = counsellorFilter === "ALL" || app.counsellor === counsellorFilter
      return matchSearch && matchCountry && matchStage && matchCounsellor
    })

    const mult = sort.direction === "asc" ? 1 : -1
    return [...list].sort((a, b) => {
      switch (sort.key) {
        case "studentName":
          return a.studentName.localeCompare(b.studentName) * mult
        case "university":
          return a.university.localeCompare(b.university) * mult
        case "course":
          return a.course.localeCompare(b.course) * mult
        case "country":
          return a.country.localeCompare(b.country) * mult
        case "status":
          return a.status.localeCompare(b.status) * mult
        case "deadline":
          return a.deadline.localeCompare(b.deadline) * mult
        case "counsellor":
          return a.counsellor.localeCompare(b.counsellor) * mult
        default:
          return 0
      }
    })
  }, [applications, search, countryFilter, stageFilter, counsellorFilter, sort])

  const pagedApps = React.useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filteredApps.slice(start, start + PAGE_SIZE)
  }, [filteredApps, page])

  const handleStageUpdate = async (appId: string, newStatus: ApplicationStatus) => {
    const target = applications.find((a) => a.id === appId)
    if (!target || target.status === newStatus) return
    const dbStatus = UI_STAGE_TO_DB[newStatus]

    setApplications((prev) =>
      prev.map((app) => (app.id === appId ? { ...app, status: newStatus } : app))
    )

    const supabase = createClient()
    const { error } = await supabase
      .from("applications")
      .update({ status: dbStatus, updated_at: new Date().toISOString() })
      .eq("id", appId)

    if (error) {
      setApplications((prev) =>
        prev.map((app) => (app.id === appId ? { ...app, status: target.status } : app))
      )
      toast.error("Failed to update application stage: " + error.message)
      return
    }
    toast.success(`Moved ${target.studentName}'s application to "${newStatus}"`)
  }

  const handleMoveStage = async (appId: string, direction: "next" | "prev") => {
    const target = applications.find((a) => a.id === appId)
    if (!target) return
    const currentIndex = PROGRESSIVE_STAGES.indexOf(target.status)
    if (currentIndex === -1) return
    const newIndex = direction === "next" ? currentIndex + 1 : currentIndex - 1
    if (newIndex < 0 || newIndex >= PROGRESSIVE_STAGES.length) return
    await handleStageUpdate(appId, PROGRESSIVE_STAGES[newIndex])
  }

  const handleExportCSV = () => {
    const headers = [
      "Application Code",
      "Student",
      "University",
      "Course",
      "Country",
      "Stage",
      "Next Action",
      "Deadline",
      "Counsellor",
    ]
    const rows = filteredApps.map((a) => [
      a.applicationCode,
      `"${a.studentName}"`,
      `"${a.university}"`,
      `"${a.course}"`,
      `"${a.country}"`,
      a.status,
      `"${STAGE_NEXT_ACTION[a.status]}"`,
      `"${a.deadline}"`,
      `"${a.counsellor}"`,
    ])
    const csvContent =
      "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `pathway_applications_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast.success(`Exported ${filteredApps.length} applications`)
  }

  const handleDeleteApplication = async (id: string, code: string) => {
    if (!window.confirm(`Are you sure you want to delete application "${code}"?`)) {
      return
    }
    const supabase = createClient()
    const { error } = await supabase.from("applications").delete().eq("id", id)
    if (error) {
      toast.error("Failed to delete application: " + error.message)
      return
    }
    setApplications((prev) => prev.filter((a) => a.id !== id))
    toast.success(`Application "${code}" deleted`)
  }

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[var(--ds-text)]">Applications</h1>
          <p className="text-[14px] text-[var(--ds-text-secondary)] mt-0.5">
            Track admissions across 11 progressive stages plus rejected outcomes.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center rounded-[4px] bg-[var(--ds-bg)] border border-[var(--ds-border)] p-1">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-[4px] text-[12px] font-medium transition-colors ${
                viewMode === "table"
                  ? "bg-[var(--ds-surface)] text-[var(--ds-text)] border border-[var(--ds-border)]"
                  : "text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] border border-transparent"
              }`}
            >
              <TableIcon className="h-3.5 w-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode("board")}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-[4px] text-[12px] font-medium transition-colors ${
                viewMode === "board"
                  ? "bg-[var(--ds-surface)] text-[var(--ds-text)] border border-[var(--ds-border)]"
                  : "text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] border border-transparent"
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              Board
            </button>
          </div>

          <Button type="button" variant="secondary" size="sm" onClick={handleExportCSV}>
            <Download className="h-4 w-4 mr-1.5" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] p-4">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ds-text-secondary)]" />
            <Input
              placeholder="Search by student, university, course or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <NativeSelect
              aria-label="Filter by country"
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="h-9 sm:w-auto"
            >
              <option value="ALL">All Countries</option>
              {countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </NativeSelect>

            <NativeSelect
              aria-label="Filter by stage"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="h-9 sm:w-auto"
            >
              <option value="ALL">All Stages</option>
              {ALL_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </NativeSelect>

            <NativeSelect
              aria-label="Filter by counsellor"
              value={counsellorFilter}
              onChange={(e) => setCounsellorFilter(e.target.value)}
              className="h-9 sm:w-auto"
            >
              <option value="ALL">All Counsellors</option>
              {counsellors.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </NativeSelect>

            <ClearFiltersButton visible={hasActiveFilters} onClear={clearFilters} />
          </div>
        </div>
      </div>

      {/* Empty States when loading / empty / no matches */}
      {loading ? (
        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-12 text-center text-[14px] text-[var(--ds-text-secondary)]">
          Loading applications...
        </div>
      ) : applications.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No applications yet"
          description="Use the New menu in the top bar to start a student university application."
        />
      ) : filteredApps.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No applications match your filters"
          description="Try clearing the search query or stage filters to view applications."
          actionLabel="Clear filters"
          onAction={clearFilters}
        />
      ) : viewMode === "table" ? (
        /* Table View (Default) */
        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] overflow-hidden">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse text-[14px] tabular-nums">
              <thead>
                <tr className="border-b border-[var(--ds-border)] bg-[var(--ds-bg)]">
                  <SortableHead
                    label="Student"
                    active={sort.key === "studentName"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "studentName"))}
                    className="pl-4"
                  />
                  <SortableHead
                    label="University"
                    active={sort.key === "university"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "university"))}
                  />
                  <SortableHead
                    label="Course"
                    active={sort.key === "course"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "course"))}
                  />
                  <SortableHead
                    label="Country"
                    active={sort.key === "country"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "country"))}
                  />
                  <SortableHead
                    label="Stage"
                    active={sort.key === "status"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "status"))}
                  />
                  <th className="py-3 px-3 text-[12px] font-semibold text-[var(--ds-text-secondary)] whitespace-nowrap">
                    Next action
                  </th>
                  <SortableHead
                    label="Deadline"
                    active={sort.key === "deadline"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "deadline"))}
                  />
                  <SortableHead
                    label="Counsellor"
                    active={sort.key === "counsellor"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "counsellor"))}
                  />
                  <th className="py-3 px-4 text-right text-[12px] font-semibold text-[var(--ds-text-secondary)]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ds-border)]">
                {pagedApps.map((app) => (
                  <tr key={app.id} className="hover:bg-[var(--ds-bg)] transition-colors">
                    <td className="py-3 px-4 font-medium text-[var(--ds-text)]">
                      {app.studentId ? (
                        <Link
                          href={`/students/${app.studentId}`}
                          className="hover:text-[var(--ds-accent)]"
                        >
                          {app.studentName}
                        </Link>
                      ) : (
                        app.studentName
                      )}
                      <span className="block text-[12px] text-[var(--ds-text-secondary)]">
                        {app.applicationCode}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-medium text-[var(--ds-text)]">
                      {app.university}
                    </td>
                    <td className="py-3 px-3">
                      <span className="text-[var(--ds-text)] block">{app.course}</span>
                      <span className="text-[12px] text-[var(--ds-text-secondary)]">{app.intake}</span>
                    </td>
                    <td className="py-3 px-3 text-[var(--ds-text-secondary)] whitespace-nowrap">
                      {app.country}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <NativeSelect
                        aria-label={`Application stage for ${app.studentName}`}
                        value={app.status}
                        onChange={(e) => handleStageUpdate(app.id, e.target.value as ApplicationStatus)}
                        className="h-8 text-[12px]"
                      >
                        {ALL_STAGES.map((stageOpt) => (
                          <option key={stageOpt} value={stageOpt}>
                            {stageOpt}
                          </option>
                        ))}
                      </NativeSelect>
                    </td>
                    <td className="py-3 px-3 text-[12px] text-[var(--ds-text-secondary)]">
                      {STAGE_NEXT_ACTION[app.status]}
                    </td>
                    <td className="py-3 px-3 text-[12px] text-[var(--ds-text-secondary)] whitespace-nowrap">
                      {app.deadline}
                    </td>
                    <td className="py-3 px-3 text-[12px] text-[var(--ds-text)] whitespace-nowrap">
                      {app.counsellor}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteApplication(app.id, app.applicationCode)}
                        className="h-8 w-8 text-[var(--ds-text-secondary)] hover:text-[var(--ds-danger)] hover:bg-[var(--ds-danger-subtle)]"
                        title="Delete Application"
                        aria-label={`Delete application ${app.applicationCode}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ListPagination
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={filteredApps.length}
            onPageChange={setPage}
          />
        </div>
      ) : (
        /* Board View: 4 fixed columns, zero page-level horizontal scroll */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {BOARD_GROUPS.map((group) => {
            const colApps = filteredApps.filter((a) => group.stages.includes(a.status))

            return (
              <div
                key={group.id}
                className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] flex flex-col min-w-0"
              >
                <div className="px-3.5 py-3 border-b border-[var(--ds-border)] bg-[var(--ds-bg)] flex items-center justify-between gap-2">
                  <h2 className="text-[14px] font-semibold text-[var(--ds-text)] truncate">
                    {group.title}
                  </h2>
                  <Badge variant="secondary">{colApps.length}</Badge>
                </div>

                <div className="p-3 space-y-3">
                  {colApps.length === 0 ? (
                    <div className="py-6 text-center text-[12px] text-[var(--ds-text-secondary)] border border-dashed border-[var(--ds-border)] rounded-[8px]">
                      No applications
                    </div>
                  ) : (
                    colApps.map((app) => {
                      const stageIdx = PROGRESSIVE_STAGES.indexOf(app.status)
                      return (
                        <div
                          key={app.id}
                          className="p-3 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[14px] font-semibold text-[var(--ds-text)] truncate">
                                {app.studentName}
                              </p>
                              <p className="text-[12px] text-[var(--ds-text-secondary)] truncate">
                                {app.university}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteApplication(app.id, app.applicationCode)}
                              className="p-1 rounded-[4px] text-[var(--ds-text-secondary)] hover:text-[var(--ds-danger)] hover:bg-[var(--ds-danger-subtle)] shrink-0"
                              title="Delete Application"
                              aria-label={`Delete application ${app.applicationCode}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <p className="text-[12px] font-medium text-[var(--ds-text)] truncate">
                            {app.course}
                          </p>

                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <StatusBadge status={app.status} />
                            <span className="text-[12px] font-medium text-[var(--ds-text-secondary)] tabular-nums">
                              {stageIdx !== -1 ? `Stage ${getStageBadgeText(app.status)}` : "Closed"}
                            </span>
                          </div>

                          <div className="pt-2 border-t border-[var(--ds-border)] flex items-center justify-between gap-2 text-[12px] text-[var(--ds-text-secondary)]">
                            <span className="truncate">{app.country} • {app.counsellor}</span>
                            {stageIdx !== -1 && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleMoveStage(app.id, "prev")}
                                  disabled={stageIdx === 0}
                                  className="p-1 rounded-[4px] hover:bg-[var(--ds-bg)] disabled:opacity-30"
                                  title="Previous stage"
                                  aria-label="Previous stage"
                                >
                                  <ArrowLeft className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoveStage(app.id, "next")}
                                  disabled={stageIdx === PROGRESSIVE_STAGES.length - 1}
                                  className="p-1 rounded-[4px] text-[var(--ds-accent)] hover:bg-[var(--ds-accent-subtle)] disabled:opacity-30"
                                  title="Next stage"
                                  aria-label="Next stage"
                                >
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
