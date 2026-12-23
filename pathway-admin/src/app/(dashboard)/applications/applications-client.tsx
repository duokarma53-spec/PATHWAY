"use client"

import * as React from "react"
import { NativeSelect } from "@/components/ui/select"
import {
  Kanban,
  Table as TableIcon,
  Search,
  ArrowRight,
  ArrowLeft,
  Download,
  Trash2,
  Layers,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import type { ApplicationStatus } from "@/components/ui/status-badge"
import type { Application } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import { toast } from "sonner"
import { CRMQuickActions } from "@/components/actions/crm-quick-actions"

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

const PIPELINE_COLUMNS: ApplicationStatus[] = [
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
  "Rejected"
]

const PIPELINE_PHASES = [
  { id: "ALL", label: "All 12 Stages", stages: PIPELINE_COLUMNS },
  { id: "PREP", label: "Preparation", stages: ["Shortlisted", "Documents Pending", "Ready to Apply"] as ApplicationStatus[] },
  { id: "REVIEW", label: "Review & Submission", stages: ["Application Submitted", "Under Review"] as ApplicationStatus[] },
  { id: "OFFERS", label: "Offer Decisions", stages: ["Conditional Offer", "Unconditional Offer", "Rejected"] as ApplicationStatus[] },
  { id: "ENROLLMENT", label: "Deposit & Visa", stages: ["Deposit Pending", "Deposit Paid", "Visa Processing", "Completed"] as ApplicationStatus[] },
]

export function ApplicationsClientView() {
  const [applications, setApplications] = React.useState<Application[]>([])
  const [viewMode, setViewMode] = React.useState<"kanban" | "table">("kanban")
  const [search, setSearch] = React.useState("")
  const [countryFilter, setCountryFilter] = React.useState("ALL")
  const [counsellorFilter, setCounsellorFilter] = React.useState("ALL")
  const [activePhase, setActivePhase] = React.useState("ALL")

  const fetchApplications = React.useCallback(async () => {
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
  }, [])

  React.useEffect(() => {
    fetchApplications()
    const supabase = createClient()
    const channel = supabase
      .channel("applications-live-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "applications" }, () => fetchApplications())
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchApplications])

  const filteredApps = React.useMemo(() => {
    return applications.filter((app) => {
      const matchSearch =
        search === "" ||
        app.university.toLowerCase().includes(search.toLowerCase()) ||
        app.studentName.toLowerCase().includes(search.toLowerCase()) ||
        app.course.toLowerCase().includes(search.toLowerCase()) ||
        app.applicationCode.toLowerCase().includes(search.toLowerCase())

      const matchCountry = countryFilter === "ALL" || app.country === countryFilter
      const matchCounsellor = counsellorFilter === "ALL" || app.counsellor === counsellorFilter

      return matchSearch && matchCountry && matchCounsellor
    })
  }, [applications, search, countryFilter, counsellorFilter])

  // Shift application stage or update stage directly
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
    const currentIndex = PIPELINE_COLUMNS.indexOf(target.status)
    if (currentIndex === -1) return
    const newIndex = direction === "next" ? currentIndex + 1 : currentIndex - 1
    if (newIndex < 0 || newIndex >= PIPELINE_COLUMNS.length) return
    await handleStageUpdate(appId, PIPELINE_COLUMNS[newIndex])
  }

  // Export CSV
  const handleExportCSV = () => {
    const headers = ["Application Code", "Student", "University", "Country", "Course", "Intake", "Counsellor", "Status", "Offer Status", "Deposit Status", "Fees"]
    const rows = filteredApps.map(a => [
      a.applicationCode,
      `"${a.studentName}"`,
      `"${a.university}"`,
      `"${a.country}"`,
      `"${a.course}"`,
      a.intake,
      `"${a.counsellor}"`,
      a.status,
      a.offerStatus,
      a.depositStatus,
      `"${a.fees}"`
    ])
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.join(","))].join("\n")
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `pathway_applications_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast.success(`Exported ${filteredApps.length} applications`)
  }

  // Delete application
  const handleDeleteApplication = async (id: string, code: string) => {
    if (!window.confirm(`Are you sure you want to delete application "${code}"?`)) {
      return;
    }
    const supabase = createClient()
    const { error } = await supabase.from("applications").delete().eq("id", id)
    if (error) {
      toast.error("Failed to delete application")
      return
    }
    setApplications((prev) => prev.filter((a) => a.id !== id));
    toast.success(`Application "${code}" deleted`);
  };

  const visibleColumns = React.useMemo(() => {
    const currentPhaseObj = PIPELINE_PHASES.find(p => p.id === activePhase)
    return currentPhaseObj ? currentPhaseObj.stages : PIPELINE_COLUMNS
  }, [activePhase])

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[var(--ds-text)]">
              Application Pipeline
            </h1>
            <span className="px-2.5 py-0.5 rounded-[4px] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] text-xs font-bold border border-[var(--ds-accent)]">
              {applications.length} Submissions Active
            </span>
          </div>
          <p className="text-xs md:text-sm text-[var(--ds-text-secondary)] mt-1">
            Complete 11-stage admissions pipeline tracking university offers, deposit payments, and visa clearances.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* View mode toggle */}
          <div className="flex items-center rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] p-1">
            <button
              onClick={() => setViewMode("kanban")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-xs font-semibold transition-all ${
                viewMode === "kanban"
                  ? "bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white"
                  : "text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]"
              }`}
            >
              <Kanban className="h-3.5 w-3.5" /> Pipeline Board
            </button>
            <button
              onClick={() => setViewMode("table")}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-xs font-semibold transition-all ${
                viewMode === "table"
                  ? "bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white"
                  : "text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]"
              }`}
            >
              <TableIcon className="h-3.5 w-3.5" /> Table View
            </button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            className="rounded-[8px] border-[var(--ds-border)] bg-[var(--ds-surface)] hover:bg-[var(--ds-bg)] text-[var(--ds-text)] text-xs h-9 px-3.5 flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5 text-[var(--ds-accent)]" /> Export CSV
          </Button>

          <CRMQuickActions />
        </div>
      </div>

      {/* Filter and Phase Navigation Toolbar */}
      <div className="rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 w-full sm:min-w-[240px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ds-text-secondary)]" />
            <input
              placeholder="Search by university, student name, course or code (e.g. APP-401)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 h-9 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)] text-xs text-[var(--ds-text)] placeholder:text-[var(--ds-text-secondary)] outline-none focus:border-[var(--ds-accent)]"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
            <NativeSelect
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value)}
              className="h-9 w-full sm:w-auto truncate rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] font-medium outline-none cursor-pointer"
            >
              <option value="ALL" className="bg-[var(--ds-bg)]">All Countries</option>
              <option value="United Kingdom" className="bg-[var(--ds-bg)]">United Kingdom</option>
              <option value="United States" className="bg-[var(--ds-bg)]">United States</option>
              <option value="Canada" className="bg-[var(--ds-bg)]">Canada</option>
              <option value="Australia" className="bg-[var(--ds-bg)]">Australia</option>
            </NativeSelect>

            <NativeSelect
              value={counsellorFilter}
              onChange={(e) => setCounsellorFilter(e.target.value)}
              className="h-9 w-full sm:w-auto truncate rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] font-medium outline-none cursor-pointer"
            >
              <option value="ALL" className="bg-[var(--ds-bg)]">All Counsellors</option>
              <option value="Rohan Varma" className="bg-[var(--ds-bg)]">Rohan Varma</option>
              <option value="Neha Sharma" className="bg-[var(--ds-bg)]">Neha Sharma</option>
              <option value="Dev Patel" className="bg-[var(--ds-bg)]">Dev Patel</option>
            </NativeSelect>
          </div>
        </div>

        {/* Phase Focus Tabs for Kanban */}
        {viewMode === "kanban" && (
          <div className="pt-2 border-t border-[var(--ds-border)] flex items-center justify-between gap-2 overflow-x-auto custom-scrollbar">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-[var(--ds-text-secondary)] text-[11px] font-semibold mr-1 flex items-center gap-1">
                <Layers className="h-3 w-3 text-[var(--ds-accent)]" /> Focus Phase:
              </span>
              {PIPELINE_PHASES.map((phase) => (
                <button
                  key={phase.id}
                  onClick={() => setActivePhase(phase.id)}
                  className={`px-3 py-1 rounded-[4px] text-xs font-semibold whitespace-nowrap transition-colors ${
                    activePhase === phase.id
                      ? "bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] border border-[var(--ds-accent)]"
                      : "text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] hover:bg-[var(--ds-bg)]"
                  }`}
                >
                  {phase.label}
                </button>
              ))}
            </div>

            <span className="text-[11px] text-[var(--ds-text-secondary)] hidden md:inline tabular-nums">
              Showing {visibleColumns.length} of {PIPELINE_COLUMNS.length} Columns
            </span>
          </div>
        )}
      </div>

      {/* View Mode 1: Interactive Kanban Board */}
      {viewMode === "kanban" ? (
        <div className="overflow-x-auto pb-6 custom-scrollbar -mx-4 px-4 md:-mx-8 md:px-8">
          <div className="flex gap-4 items-start">
            {visibleColumns.map((stage) => {
              const stageApps = filteredApps.filter((a) => a.status === stage)
              const count = stageApps.length

              return (
                <div
                  key={stage}
                  className="w-[280px] shrink-0 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] flex flex-col max-h-[75vh] overflow-hidden"
                >
                  {/* Column Header */}
                  <div className="p-3.5 border-b border-[var(--ds-border)] bg-[var(--ds-bg)] flex items-center justify-between">
                    <span className="text-xs font-bold text-[var(--ds-text)] truncate">{stage}</span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-[4px] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] border border-[var(--ds-accent)]">
                      {count}
                    </span>
                  </div>

                  {/* Cards container */}
                  <div className="p-3 space-y-3 overflow-y-auto custom-scrollbar flex-1 min-h-[140px]">
                    {stageApps.length === 0 ? (
                      <div className="py-8 text-center text-[11px] text-[var(--ds-text-secondary)] border border-dashed border-[var(--ds-border)] rounded-[8px]">
                        No submissions
                      </div>
                    ) : (
                      stageApps.map((app) => (
                        <div
                          key={app.id}
                          className="p-3.5 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] hover:border-[var(--ds-accent)] hover:bg-[var(--ds-accent-subtle)] transition-all space-y-2 group"
                        >
                          <div className="flex items-start justify-between gap-1.5">
                            <h4 className="text-xs font-bold text-[var(--ds-text)] leading-tight group-hover:text-[var(--ds-accent)] transition-colors">
                              {app.university}
                            </h4>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-[10px] tabular-nums font-semibold px-1.5 py-0.5 rounded bg-[var(--ds-bg)] text-[var(--ds-accent)]">
                                {app.applicationCode}
                              </span>
                              <button
                                onClick={() => handleDeleteApplication(app.id, app.applicationCode)}
                                className="text-[var(--ds-text-secondary)] hover:text-[var(--ds-danger)] transition-colors p-0.5"
                                title="Delete Application"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>

                          <p className="text-[11px] text-[var(--ds-accent)] font-medium truncate">{app.course}</p>

                          <div className="pt-1.5 border-t border-[var(--ds-border)] text-[11px] text-[var(--ds-text-secondary)] flex items-center justify-between">
                            <span className="font-semibold text-[var(--ds-text)] truncate">{app.studentName}</span>
                            <span className="shrink-0 text-[10px] text-[var(--ds-text-secondary)]">{app.country}</span>
                          </div>

                          <div className="flex items-center justify-between text-[10px] text-[var(--ds-text-secondary)]">
                            <span>Intake: <strong className="text-[var(--ds-text)]">{app.intake}</strong></span>
                            <span>{app.fees}</span>
                          </div>

                          {/* Stage shift buttons */}
                          <div className="pt-2 border-t border-[var(--ds-border)] flex items-center justify-between gap-1">
                            <button
                              onClick={() => handleMoveStage(app.id, "prev")}
                              className="p-1 rounded-[4px] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] hover:bg-[var(--ds-bg)] transition-colors disabled:opacity-20"
                              title="Move to previous stage"
                              disabled={PIPELINE_COLUMNS.indexOf(app.status) === 0}
                            >
                              <ArrowLeft className="h-3 w-3" />
                            </button>

                            <span className="text-[10px] text-[var(--ds-text-secondary)] font-medium truncate">
                              {app.counsellor}
                            </span>

                            <button
                              onClick={() => handleMoveStage(app.id, "next")}
                              className="p-1 rounded-[4px] text-[var(--ds-accent)] hover:text-[var(--ds-accent)] hover:bg-[var(--ds-accent-subtle)] transition-colors disabled:opacity-20 flex items-center gap-0.5 text-[10px] font-semibold"
                              title="Advance to next stage"
                              disabled={PIPELINE_COLUMNS.indexOf(app.status) === PIPELINE_COLUMNS.length - 1}
                            >
                              <span>Next</span>
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        /* View Mode 2: Table View */
        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] overflow-hidden">
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse text-xs md:text-sm">
              <thead>
                <tr className="border-b border-[var(--ds-border)] bg-[var(--ds-bg)] text-[var(--ds-text-secondary)] text-[11px] tracking-wider font-semibold">
                  <th className="py-3.5 px-4">Application</th>
                  <th className="py-3.5 px-3">Student</th>
                  <th className="py-3.5 px-3">University</th>
                  <th className="py-3.5 px-3">Course &amp; Intake</th>
                  <th className="py-3.5 px-3">Pipeline Status</th>
                  <th className="py-3.5 px-3">Offer Status</th>
                  <th className="py-3.5 px-3">Deposit</th>
                  <th className="py-3.5 px-3">Deadline</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ds-border)]">
                {filteredApps.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-[var(--ds-text-secondary)]">
                      No application records found matching criteria.
                    </td>
                  </tr>
                ) : (
                  filteredApps.map((app) => (
                    <tr key={app.id} className="hover:bg-[var(--ds-bg)] transition-colors">
                      <td className="py-3.5 px-4 tabular-nums font-medium text-[var(--ds-accent)]">
                        {app.applicationCode}
                      </td>
                      <td className="py-3.5 px-3 font-semibold text-[var(--ds-text)]">
                        {app.studentName}
                      </td>
                      <td className="py-3.5 px-3">
                        <span className="font-semibold text-[var(--ds-text)] block">{app.university}</span>
                        <span className="text-[11px] text-[var(--ds-text-secondary)]">{app.country}</span>
                      </td>
                      <td className="py-3.5 px-3">
                        <p className="font-medium text-[var(--ds-text)]">{app.course}</p>
                        <p className="text-[11px] text-[var(--ds-accent)] font-semibold">{app.intake}</p>
                      </td>
                      <td className="py-3.5 px-3">
                        <NativeSelect
                          aria-label={`Application status for ${app.studentName}`}
                          value={app.status}
                          onChange={(e) => handleStageUpdate(app.id, e.target.value as ApplicationStatus)}
                          className="h-8 rounded-[4px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-2 text-xs text-[var(--ds-text)] outline-none"
                        >
                          {PIPELINE_COLUMNS.map((stageOpt) => (
                            <option key={stageOpt} value={stageOpt} className="bg-[var(--ds-bg)]">
                              {stageOpt}
                            </option>
                          ))}
                        </NativeSelect>
                      </td>
                      <td className="py-3.5 px-3">
                        <span className="px-2 py-0.5 rounded text-xs bg-[var(--ds-bg)] text-[var(--ds-text-secondary)] font-medium border border-[var(--ds-border)]">
                          {app.offerStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-3">
                        <span className={app.depositStatus === "Paid" ? "text-[var(--ds-success)] font-semibold" : "text-[var(--ds-text-secondary)]"}>
                          {app.depositStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-[var(--ds-text-secondary)] tabular-nums">
                        {app.deadline}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          onClick={() => handleDeleteApplication(app.id, app.applicationCode)}
                          className="p-1 rounded-[4px] text-[var(--ds-text-secondary)] hover:text-[var(--ds-danger)] hover:bg-[var(--ds-danger-subtle)] transition-colors"
                          title="Delete Application"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
