"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  Mail,
  MessageCircle,
  Pencil,
  Phone,
  Send,
  Trash2,
} from "lucide-react"
import type { ApplicationStatus } from "@/components/ui/status-badge"
import { createClient } from "@/lib/supabase/client"
import {
  PwButton,
  PwEmptyState,
  PwErrorState,
  PwInput,
  PwModal,
  PwSelect,
  PwSkeleton,
  PwStatusBadge,
  PwTextarea,
  pwToast,
} from "@/components/design-system"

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

const ALL_STAGES: ApplicationStatus[] = [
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
  "Rejected",
]

interface AppDetailData {
  id: string
  applicationCode: string
  studentId: string
  studentName: string
  studentPhone: string
  studentEmail: string
  universityId: string
  universityName: string
  countryName: string
  courseName: string
  intakeTerm: string
  counsellorName: string
  status: ApplicationStatus
  offerStatus: string
  depositStatus: string
  visaStatus: string
  deadline: string
  rawDeadline: string
  tuitionFee: string
  notes: string
}

interface NoteRow {
  id: string
  author: string
  content: string
  timestamp: string
}

interface HistoryRow {
  id: string
  previousStatus: string
  newStatus: string
  notes: string
  timestamp: string
}

interface FollowupTaskRow {
  id: string
  title: string
  dueDate: string
  status: string
}

export function ApplicationDetailClient({ applicationId }: { applicationId: string }) {
  const router = useRouter()
  const [loading, setLoading] = React.useState(true)
  const [fetchError, setFetchError] = React.useState<string | null>(null)
  const [notFound, setNotFound] = React.useState(false)
  const [app, setApp] = React.useState<AppDetailData | null>(null)
  const [universities, setUniversities] = React.useState<{ id: string; name: string; country: string }[]>([])
  const [notes, setNotes] = React.useState<NoteRow[]>([])
  const [history, setHistory] = React.useState<HistoryRow[]>([])
  const [tasks, setTasks] = React.useState<FollowupTaskRow[]>([])

  const [newNote, setNewNote] = React.useState("")
  const [savingNote, setSavingNote] = React.useState(false)
  const [followupTitle, setFollowupTitle] = React.useState("")
  const [followupDate, setFollowupDate] = React.useState("")
  const [savingFollowup, setSavingFollowup] = React.useState(false)

  const [editOpen, setEditOpen] = React.useState(false)
  const [editUniversityId, setEditUniversityId] = React.useState("")
  const [editCourseName, setEditCourseName] = React.useState("")
  const [editIntakeTerm, setEditIntakeTerm] = React.useState("")
  const [editStage, setEditStage] = React.useState<ApplicationStatus>("Shortlisted")
  const [editOfferStatus, setEditOfferStatus] = React.useState("pending")
  const [editDepositStatus, setEditDepositStatus] = React.useState("not_required")
  const [editVisaStatus, setEditVisaStatus] = React.useState("not_started")
  const [editDeadline, setEditDeadline] = React.useState("")
  const [editTuitionFee, setEditTuitionFee] = React.useState("")
  const [editNotes, setEditNotes] = React.useState("")
  const [editErrors, setEditErrors] = React.useState<Record<string, string>>({})
  const [editDirty, setEditDirty] = React.useState(false)
  const [savingEdit, setSavingEdit] = React.useState(false)

  const loadApplication = React.useCallback(async () => {
    setFetchError(null)
    try {
      const supabase = createClient()
      const { data: row, error } = await supabase
        .from("applications")
        .select(
          "*, students(id, first_name, last_name, phone, email), universities(id, name, country), profiles(full_name)"
        )
        .eq("id", applicationId)
        .maybeSingle()

      if (error) {
        setFetchError(error.message)
        setLoading(false)
        return
      }
      if (!row) {
        setNotFound(true)
        setLoading(false)
        return
      }

      setNotFound(false)
      const studentId = row.student_id || ""
      const detail: AppDetailData = {
        id: row.id,
        applicationCode: row.application_ref || `APP-${String(row.id).slice(0, 6).toUpperCase()}`,
        studentId,
        studentName: row.students
          ? `${row.students.first_name || ""} ${row.students.last_name || ""}`.trim()
          : "Student",
        studentPhone: row.students?.phone || "",
        studentEmail: row.students?.email || "",
        universityId: row.university_id || "",
        universityName: row.universities?.name || "University",
        countryName: row.universities?.country || "Study Abroad",
        courseName: row.course_name || "Degree Program",
        intakeTerm: row.intake_term || "Upcoming",
        counsellorName: row.profiles?.full_name || "Owner",
        status: DB_STAGE_TO_UI[row.status] || "Shortlisted",
        offerStatus: row.offer_status || "pending",
        depositStatus: row.deposit_status || "not_required",
        visaStatus: row.visa_status || "not_started",
        deadline: row.deadline || "Rolling",
        rawDeadline: /^\d{4}-\d{2}-\d{2}$/.test(String(row.deadline || "")) ? String(row.deadline) : "",
        tuitionFee: row.tuition_fee || "—",
        notes: row.notes || "",
      }
      setApp(detail)

      const [notesRes, histRes, tasksRes, uniRes] = await Promise.all([
        supabase
          .from("notes")
          .select("id, content, created_at, profiles(full_name)")
          .eq("application_id", applicationId)
          .order("created_at", { ascending: false }),
        supabase
          .from("application_status_history")
          .select("id, previous_status, new_status, notes, created_at")
          .eq("application_id", applicationId)
          .order("created_at", { ascending: false }),
        studentId
          ? supabase
              .from("tasks")
              .select("id, title, due_date, status")
              .eq("student_id", studentId)
              .order("due_date", { ascending: true })
          : Promise.resolve({ data: [] }),
        supabase.from("universities").select("id, name, country").order("name", { ascending: true }),
      ])

      if (notesRes.data) {
        setNotes(
          (notesRes.data as {
            id: string
            content: string
            created_at: string | null
            profiles?: { full_name?: string | null } | { full_name?: string | null }[] | null
          }[]).map((n) => {
            const prof = Array.isArray(n.profiles) ? n.profiles[0] : n.profiles
            return {
              id: n.id,
              author: prof?.full_name || "Owner",
              content: n.content,
              timestamp: n.created_at ? new Date(n.created_at).toLocaleString("en-IN") : "",
            }
          })
        )
      }

      if (histRes.data) {
        setHistory(
          (histRes.data as {
            id: string
            previous_status: string | null
            new_status: string
            notes: string | null
            created_at: string | null
          }[]).map((h) => ({
            id: h.id,
            previousStatus: h.previous_status ? DB_STAGE_TO_UI[h.previous_status] || h.previous_status : "Created",
            newStatus: DB_STAGE_TO_UI[h.new_status] || h.new_status,
            notes: h.notes || "",
            timestamp: h.created_at ? new Date(h.created_at).toLocaleString("en-IN") : "",
          }))
        )
      }

      if (tasksRes.data) {
        setTasks(
          (tasksRes.data as {
            id: string
            title: string
            due_date: string | null
            status: string
          }[]).map((t) => ({
            id: t.id,
            title: t.title,
            dueDate: t.due_date ? new Date(t.due_date).toLocaleDateString("en-IN") : "No due date",
            status: t.status,
          }))
        )
      }

      if (uniRes.data) {
        setUniversities(
          uniRes.data.map((u) => ({ id: u.id, name: u.name, country: u.country || "" }))
        )
      }
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : "Failed to load application")
    } finally {
      setLoading(false)
    }
  }, [applicationId])

  React.useEffect(() => {
    loadApplication()
  }, [loadApplication])

  const handleStageChange = async (newStage: ApplicationStatus) => {
    if (!app || app.status === newStage) return
    const prevStage = app.status
    const dbStatus = UI_STAGE_TO_DB[newStage]
    const prevDbStatus = UI_STAGE_TO_DB[prevStage]

    setApp((curr) => (curr ? { ...curr, status: newStage } : curr))
    const supabase = createClient()
    const { error } = await supabase
      .from("applications")
      .update({ status: dbStatus, updated_at: new Date().toISOString() })
      .eq("id", app.id)

    if (error) {
      setApp((curr) => (curr ? { ...curr, status: prevStage } : curr))
      pwToast.error("Failed to update stage", error.message)
      return
    }

    await supabase.from("application_status_history").insert([
      {
        application_id: app.id,
        previous_status: prevDbStatus,
        new_status: dbStatus,
        notes: `Moved from ${prevStage} to ${newStage}`,
      },
    ])

    pwToast.success(`Stage updated to "${newStage}"`)
    loadApplication()
  }

  const openEdit = () => {
    if (!app) return
    setEditUniversityId(app.universityId)
    setEditCourseName(app.courseName)
    setEditIntakeTerm(app.intakeTerm)
    setEditStage(app.status)
    setEditOfferStatus(app.offerStatus)
    setEditDepositStatus(app.depositStatus)
    setEditVisaStatus(app.visaStatus)
    setEditDeadline(app.rawDeadline)
    setEditTuitionFee(app.tuitionFee === "—" ? "" : app.tuitionFee)
    setEditNotes(app.notes)
    setEditErrors({})
    setEditDirty(false)
    setEditOpen(true)
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!app) return
    const errors: Record<string, string> = {}
    if (!editUniversityId) errors.universityId = "Please select a university."
    if (!editCourseName.trim()) errors.courseName = "Course name is required."
    if (Object.keys(errors).length > 0) {
      setEditErrors(errors)
      return
    }

    setSavingEdit(true)
    const supabase = createClient()
    const dbStatus = UI_STAGE_TO_DB[editStage]
    const { error } = await supabase
      .from("applications")
      .update({
        university_id: editUniversityId,
        course_name: editCourseName.trim(),
        intake_term: editIntakeTerm.trim() || "Sept 2026",
        status: dbStatus,
        offer_status: editOfferStatus,
        deposit_status: editDepositStatus,
        visa_status: editVisaStatus,
        deadline: editDeadline.trim() || null,
        tuition_fee: editTuitionFee.trim() || null,
        notes: editNotes.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", app.id)

    setSavingEdit(false)
    if (error) {
      pwToast.error("Failed to update application", error.message)
      return
    }

    if (app.status !== editStage) {
      await supabase.from("application_status_history").insert([
        {
          application_id: app.id,
          previous_status: UI_STAGE_TO_DB[app.status],
          new_status: dbStatus,
          notes: "Updated from application profile",
        },
      ])
    }

    setEditDirty(false)
    setEditOpen(false)
    pwToast.success("Application updated")
    loadApplication()
  }

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!app || !newNote.trim()) return
    setSavingNote(true)
    const supabase = createClient()
    const { error } = await supabase.from("notes").insert([
      {
        application_id: app.id,
        student_id: app.studentId || null,
        content: newNote.trim(),
      },
    ])
    setSavingNote(false)
    if (error) {
      pwToast.error("Failed to save note", error.message)
      return
    }
    setNewNote("")
    pwToast.success("Note saved")
    loadApplication()
  }

  const handleAddFollowup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!app || !app.studentId || !followupTitle.trim()) return
    setSavingFollowup(true)
    const supabase = createClient()
    const { error } = await supabase.from("tasks").insert([
      {
        title: followupTitle.trim(),
        student_id: app.studentId,
        due_date: followupDate ? new Date(`${followupDate}T10:00:00+05:30`).toISOString() : null,
        category: "follow_up",
        priority: "medium",
        status: "pending",
      },
    ])
    setSavingFollowup(false)
    if (error) {
      pwToast.error("Failed to schedule follow-up", error.message)
      return
    }
    setFollowupTitle("")
    setFollowupDate("")
    pwToast.success("Follow-up scheduled")
    loadApplication()
  }

  const handleToggleTask = async (taskId: string) => {
    const target = tasks.find((t) => t.id === taskId)
    if (!target) return
    const nextStatus = target.status === "completed" ? "pending" : "completed"
    const supabase = createClient()
    const { error } = await supabase.from("tasks").update({ status: nextStatus }).eq("id", taskId)
    if (error) {
      pwToast.error("Could not update task", error.message)
      return
    }
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)))
  }

  const handleDelete = async () => {
    if (!app) return
    if (!window.confirm(`Delete application "${app.applicationCode}"?`)) return
    const supabase = createClient()
    const { error } = await supabase.from("applications").delete().eq("id", app.id)
    if (error) {
      pwToast.error("Failed to delete application", error.message)
      return
    }
    pwToast.success(`Application "${app.applicationCode}" deleted`)
    router.push("/applications")
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-6 max-w-6xl mx-auto pb-16">
        <PwSkeleton className="h-9 w-48 rounded-full" />
        <PwSkeleton className="h-36 rounded-[20px]" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <PwSkeleton className="h-56 rounded-[18px]" />
          <PwSkeleton className="h-56 rounded-[18px]" />
        </div>
      </div>
    )
  }

  if (fetchError) {
    return (
      <div className="flex flex-col gap-4 max-w-6xl mx-auto pb-16">
        <PwButton variant="secondary" size="sm" asChild className="w-fit">
          <Link href="/applications">
            <ArrowLeft className="h-4 w-4" /> Back to Applications
          </Link>
        </PwButton>
        <PwErrorState
          title="Could not load application"
          message={fetchError}
          onRetry={loadApplication}
        />
      </div>
    )
  }

  if (notFound || !app) {
    return (
      <div className="max-w-6xl mx-auto pb-16">
        <PwEmptyState
          icon={FileText}
          title="Application Not Found"
          description="This application does not exist or has been removed."
          actionLabel="Back to Applications"
          onAction={() => router.push("/applications")}
        />
      </div>
    )
  }

  const digits = app.studentPhone.replace(/[^0-9]/g, "")

  return (
    <div className="flex flex-col gap-6 max-w-6xl mx-auto pb-16">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <PwButton variant="secondary" size="sm" asChild>
            <Link href="/applications">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Applications
            </Link>
          </PwButton>
          <span className="inline-flex items-center rounded-full border border-[var(--pw-border)] bg-[var(--pw-surface)] px-3 py-1 text-[12px] font-semibold text-[var(--pw-ink)] tabular-nums">
            {app.applicationCode}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <PwButton variant="secondary" size="sm" onClick={openEdit}>
            <Pencil className="h-3.5 w-3.5" /> Edit Application
          </PwButton>
          <PwButton variant="danger" size="sm" onClick={handleDelete}>
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </PwButton>
        </div>
      </div>

      {/* Header Card */}
      <div className="pw-liquid-card p-6 md:p-8">
        <span className="pw-liquid-sheen" aria-hidden="true" />
        <div className="relative z-[3] space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[24px] md:text-[28px] font-bold tracking-tight text-[var(--pw-ink)]">
                {app.universityName}
              </h1>
              <PwStatusBadge status={app.status} />
            </div>
            <p className="text-[14px] text-[var(--pw-ink-secondary)]">
              {app.courseName} • {app.countryName} • Intake:{" "}
              <strong className="text-[var(--pw-ink)]">{app.intakeTerm}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {app.studentPhone && (
              <>
                <PwButton variant="secondary" size="sm" asChild>
                  <a href={`tel:${app.studentPhone}`}>
                    <Phone className="h-3.5 w-3.5" /> Call
                  </a>
                </PwButton>
                <a
                  href={`https://wa.me/${digits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 h-8 rounded-full text-[13px] font-medium bg-[var(--pw-success-subtle)] text-[var(--pw-success)] border border-[rgba(244,162,97,0.34)] hover:opacity-90"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                </a>
              </>
            )}
            {app.studentEmail && (
              <PwButton variant="secondary" size="sm" asChild>
                <a href={`mailto:${app.studentEmail}`}>
                  <Mail className="h-3.5 w-3.5" /> Email
                </a>
              </PwButton>
            )}
          </div>
        </div>

        <div className="pt-5 border-t border-[var(--pw-border)] grid grid-cols-2 sm:grid-cols-4 gap-4 items-end">
          <div>
            <p className="text-[11px] font-medium text-[var(--pw-ink-muted)] mb-1">Student</p>
            {app.studentId ? (
              <Link
                href={`/students/${app.studentId}`}
                className="text-[14px] font-semibold text-[var(--pw-ink)] hover:text-[var(--pw-orange-text)]"
              >
                {app.studentName}
              </Link>
            ) : (
              <p className="text-[14px] font-semibold text-[var(--pw-ink)]">{app.studentName}</p>
            )}
          </div>
          <div>
            <p className="text-[11px] font-medium text-[var(--pw-ink-muted)] mb-1">Tuition Fee</p>
            <p className="text-[14px] font-bold text-[var(--pw-ink)] tabular-nums">{app.tuitionFee}</p>
          </div>
          <div>
            <p className="text-[11px] font-medium text-[var(--pw-ink-muted)] mb-1">Deadline</p>
            <p className="text-[14px] font-semibold text-[var(--pw-warning)] tabular-nums">
              {app.deadline}
            </p>
          </div>
          <PwSelect
            label="Stage"
            value={app.status}
            onChange={(e) => handleStageChange(e.target.value as ApplicationStatus)}
          >
            {ALL_STAGES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </PwSelect>
        </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left: Applicant & Decisions + Notes */}
        <div className="lg:col-span-2 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="pw-liquid-card p-5">
              <span className="pw-liquid-sheen" aria-hidden="true" />
              <div className="relative z-[3] space-y-3">
              <h2 className="text-[14px] font-semibold text-[var(--pw-ink)] flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-[var(--pw-orange-text)]" /> Applicant Details
              </h2>
              <div className="text-[13px] space-y-2">
                <div>
                  <span className="text-[11px] text-[var(--pw-ink-muted)] block">Student Name</span>
                  <strong className="text-[var(--pw-ink)]">{app.studentName}</strong>
                </div>
                <div>
                  <span className="text-[11px] text-[var(--pw-ink-muted)] block">
                    Assigned Counsellor
                  </span>
                  <strong className="text-[var(--pw-ink)]">{app.counsellorName}</strong>
                </div>
              </div>
              </div>
            </div>

            <div className="pw-liquid-card p-5">
              <span className="pw-liquid-sheen" aria-hidden="true" />
              <div className="relative z-[3] space-y-3">
              <h2 className="text-[14px] font-semibold text-[var(--pw-ink)] flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[var(--pw-success)]" /> Milestones &amp; Decisions
              </h2>
              <div className="text-[13px] space-y-2">
                <div>
                  <span className="text-[11px] text-[var(--pw-ink-muted)] block">Offer Decision</span>
                  <strong className="text-[var(--pw-ink)] capitalize">{app.offerStatus}</strong>
                </div>
                <div>
                  <span className="text-[11px] text-[var(--pw-ink-muted)] block">Deposit &amp; Visa</span>
                  <strong className="text-[var(--pw-ink)] capitalize">
                    {app.depositStatus.replace(/_/g, " ")} • {app.visaStatus.replace(/_/g, " ")}
                  </strong>
                </div>
              </div>
              </div>
            </div>
          </div>

          {/* Notes */}
          <div className="pw-liquid-card-opaque pw-liquid-no-lift p-5">
            <span className="pw-liquid-sheen" aria-hidden="true" />
            <div className="relative z-[3] space-y-4">
            <h2 className="text-[15px] font-semibold text-[var(--pw-ink)]">
              Application Notes ({notes.length})
            </h2>
            <form onSubmit={handleAddNote} className="space-y-2.5">
              <PwTextarea
                aria-label="Add note"
                placeholder="Write a note about university correspondence, offer conditions, or next steps..."
                rows={3}
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
              />
              <div className="flex justify-end">
                <PwButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  loading={savingNote}
                  disabled={!newNote.trim()}
                >
                  <Send className="h-3.5 w-3.5" /> Post Note
                </PwButton>
              </div>
            </form>

            {notes.length === 0 ? (
              <p className="text-[12px] text-[var(--pw-ink-muted)] py-3">No notes recorded yet.</p>
            ) : (
              <div className="space-y-2.5 pt-2 border-t border-[var(--pw-border)]">
                {notes.map((n) => (
                  <div
                    key={n.id}
                    className="pw-liquid-well p-3.5 space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px] text-[var(--pw-ink-muted)]">
                      <strong className="text-[var(--pw-ink)]">{n.author}</strong>
                      <span className="tabular-nums">{n.timestamp}</span>
                    </div>
                    <p className="text-[13px] text-[var(--pw-ink-secondary)] whitespace-pre-wrap">
                      {n.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
          </div>
        </div>

        {/* Right: Follow-ups + Stage History */}
        <div className="space-y-6">
          {app.studentId && (
            <div className="pw-liquid-card-opaque pw-liquid-no-lift p-5">
              <span className="pw-liquid-sheen" aria-hidden="true" />
              <div className="relative z-[3] space-y-4">
              <h2 className="text-[15px] font-semibold text-[var(--pw-ink)]">
                Student Follow-ups ({tasks.length})
              </h2>
              <form onSubmit={handleAddFollowup} className="space-y-2.5">
                <PwInput
                  aria-label="Follow-up title"
                  placeholder="Next follow-up task..."
                  value={followupTitle}
                  onChange={(e) => setFollowupTitle(e.target.value)}
                />
                <PwInput
                  aria-label="Follow-up due date"
                  type="date"
                  value={followupDate}
                  onChange={(e) => setFollowupDate(e.target.value)}
                />
                <PwButton
                  type="submit"
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  loading={savingFollowup}
                  disabled={!followupTitle.trim()}
                >
                  Schedule Follow-up
                </PwButton>
              </form>

              {tasks.length === 0 ? (
                <p className="text-[12px] text-[var(--pw-ink-muted)]">No tasks linked yet.</p>
              ) : (
                <div className="space-y-2 pt-2 border-t border-[var(--pw-border)]">
                  {tasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-start gap-2.5 rounded-[12px] border border-[var(--pw-border)] p-3 text-[12px]"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleTask(t.id)}
                        aria-label={`Toggle task ${t.title}`}
                        className={`mt-0.5 h-4 w-4 rounded-[4px] border flex items-center justify-center shrink-0 cursor-pointer ${
                          t.status === "completed"
                            ? "bg-[linear-gradient(135deg,#F4A261_0%,#E8742C_100%)] border-[#F6D7B0] text-[#140D0A]"
                            : "border-[rgba(246,215,176,0.3)] bg-[rgba(20,13,10,0.72)]"
                        }`}
                      >
                        {t.status === "completed" && <CheckCircle2 className="h-3 w-3" />}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`font-medium ${
                            t.status === "completed"
                              ? "line-through text-[var(--pw-ink-muted)]"
                              : "text-[var(--pw-ink)]"
                          }`}
                        >
                          {t.title}
                        </p>
                        <p className="text-[11px] text-[var(--pw-ink-muted)] tabular-nums">
                          {t.dueDate}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              </div>
            </div>
          )}

          <div className="pw-liquid-card-opaque pw-liquid-no-lift p-5">
            <span className="pw-liquid-sheen" aria-hidden="true" />
            <div className="relative z-[3] space-y-3">
            <h2 className="text-[15px] font-semibold text-[var(--pw-ink)] flex items-center gap-2">
              <Clock className="h-4 w-4 text-[var(--pw-ink-muted)]" /> Stage History
            </h2>
            {history.length === 0 ? (
              <p className="text-[12px] text-[var(--pw-ink-muted)]">No stage history logged yet.</p>
            ) : (
              <div className="space-y-2.5">
                {history.map((h) => (
                  <div
                    key={h.id}
                    className="pw-liquid-well p-3 text-[12px] space-y-0.5"
                  >
                    <p className="font-semibold text-[var(--pw-ink)]">
                      {h.previousStatus} → {h.newStatus}
                    </p>
                    {h.notes && <p className="text-[var(--pw-ink-secondary)]">{h.notes}</p>}
                    <p className="text-[11px] text-[var(--pw-ink-muted)] tabular-nums">{h.timestamp}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      <PwModal
        open={editOpen}
        onOpenChange={(open) => {
          if (!open && editDirty && !window.confirm("Discard unsaved application changes?")) return
          setEditOpen(open)
        }}
        title="Edit Application"
        description={`Updating ${app.applicationCode} for ${app.studentName}`}
        size="lg"
      >
        <form noValidate onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PwSelect
              label="University *"
              value={editUniversityId}
              onChange={(e) => {
                setEditUniversityId(e.target.value)
                setEditDirty(true)
              }}
              error={editErrors.universityId}
            >
              <option value="">Select university...</option>
              {universities.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.country})
                </option>
              ))}
            </PwSelect>

            <PwInput
              label="Course Name *"
              value={editCourseName}
              onChange={(e) => {
                setEditCourseName(e.target.value)
                setEditDirty(true)
              }}
              error={editErrors.courseName}
            />

            <PwInput
              label="Intake Term"
              value={editIntakeTerm}
              onChange={(e) => {
                setEditIntakeTerm(e.target.value)
                setEditDirty(true)
              }}
            />

            <PwSelect
              label="Stage"
              value={editStage}
              onChange={(e) => {
                setEditStage(e.target.value as ApplicationStatus)
                setEditDirty(true)
              }}
            >
              {ALL_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </PwSelect>

            <PwSelect
              label="Offer Decision"
              value={editOfferStatus}
              onChange={(e) => {
                setEditOfferStatus(e.target.value)
                setEditDirty(true)
              }}
            >
              <option value="pending">Pending</option>
              <option value="conditional">Conditional</option>
              <option value="unconditional">Unconditional</option>
              <option value="declined">Declined</option>
            </PwSelect>

            <PwSelect
              label="Deposit Status"
              value={editDepositStatus}
              onChange={(e) => {
                setEditDepositStatus(e.target.value)
                setEditDirty(true)
              }}
            >
              <option value="not_required">Not Required</option>
              <option value="pending">Pending</option>
              <option value="paid">Paid</option>
            </PwSelect>

            <PwSelect
              label="Visa Status"
              value={editVisaStatus}
              onChange={(e) => {
                setEditVisaStatus(e.target.value)
                setEditDirty(true)
              }}
            >
              <option value="not_started">Not Started</option>
              <option value="in_process">In Process</option>
              <option value="granted">Granted</option>
              <option value="refused">Refused</option>
            </PwSelect>

            <PwInput
              label="Deadline"
              type="date"
              value={editDeadline}
              onChange={(e) => {
                setEditDeadline(e.target.value)
                setEditDirty(true)
              }}
            />
          </div>

          <PwInput
            label="Tuition Fee"
            value={editTuitionFee}
            onChange={(e) => {
              setEditTuitionFee(e.target.value)
              setEditDirty(true)
            }}
          />

          <PwTextarea
            label="Notes"
            rows={3}
            value={editNotes}
            onChange={(e) => {
              setEditNotes(e.target.value)
              setEditDirty(true)
            }}
          />

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-[var(--pw-border)]">
            <PwButton
              type="button"
              variant="secondary"
              onClick={() => {
                if (editDirty && !window.confirm("Discard unsaved application changes?")) return
                setEditDirty(false)
                setEditOpen(false)
              }}
            >
              Cancel
            </PwButton>
            <PwButton type="submit" variant="primary" loading={savingEdit}>
              Save Changes
            </PwButton>
          </div>
        </form>
      </PwModal>
    </div>
  )
}
