"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  Calendar,
  CheckCircle2,
  CreditCard,
  FileText,
  FileWarning,
  GraduationCap,
  Inbox,
  Plus,
  Search,
  BarChart3,
} from "lucide-react"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts"
import { format, subMonths } from "date-fns"
import { createClient } from "@/lib/supabase/client"
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error"
import { useAdminProfile } from "@/lib/profile/use-admin-profile"
import { recalculateStudentDocumentProgress } from "@/lib/local-vault/documents-service"
import { AppointmentFormModal } from "@/components/forms/appointment-form-modal"
import {
  PwButton,
  PwDataTable,
  PwEmptyState,
  PwErrorState,
  PwInput,
  PwModal,
  PwSelect,
  PwStatCard,
  PwStatCardSkeleton,
  PwStatusBadge,
  PwTableSkeleton,
  PwTabs,
  pwToast,
  type PwColumn,
} from "@/components/design-system"

function toIstDateKey(input: string | Date): string {
  const d = typeof input === "string" ? new Date(input) : input
  if (Number.isNaN(d.getTime())) return ""
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d)
}

function toIstMonthKey(input: string | Date): string {
  const d = typeof input === "string" ? new Date(input) : input
  if (Number.isNaN(d.getTime())) return ""
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
  }).format(d)
}

function formatIstDate(input: string | Date): string {
  const d = typeof input === "string" ? new Date(input) : input
  if (Number.isNaN(d.getTime())) return "—"
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d)
}

function formatIstTime(input: string | Date): string {
  const d = typeof input === "string" ? new Date(input) : input
  if (Number.isNaN(d.getTime())) return "—"
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d)
}

function getIstGreeting(): string {
  const hourStr = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    hour12: false,
  }).format(new Date())
  const hour = Number(hourStr)
  if (Number.isNaN(hour) || hour < 12) return "Good morning"
  if (hour < 17) return "Good afternoon"
  return "Good evening"
}

interface RawTask {
  id: string
  title: string
  dueDate: string
  dueKey: string
  isOverdue: boolean
  isDueToday: boolean
  category: string
  entityName: string
  href: string
  assignedTo: string | null
}

interface RawAppointment {
  id: string
  scheduledAt: string
  timeLabel: string
  studentName: string
  counsellorName: string
  counsellorId: string | null
  mode: string
  status: string
  href: string
}

interface RawLead {
  id: string
  fullName: string
  destination: string
  course: string
  email: string
  phone: string
  statusDb: string
  statusLabel: string
  counsellorName: string
  assignedCounsellor: string | null
  createdAt: string
  dateLabel: string
}

interface RawStudent {
  id: string
  status: string
  assignedCounsellor: string | null
  createdAt: string
}

interface RawApplication {
  id: string
  status: string
  assignedCounsellor: string | null
}

interface RawDocument {
  id: string
  title: string
  studentName: string
  statusDb: string
  statusLabel: string
  studentId: string | null
  counsellorId: string | null
  href: string
}

interface RawPayment {
  id: string
  totalAmount: number
  paidAmount: number
  status: string
  counsellorId: string | null
}

const TASK_CATEGORY_LABELS: Record<string, string> = {
  follow_up: "Call follow-up",
  whatsapp_follow_up: "WhatsApp follow-up",
  email_follow_up: "Email follow-up",
  document_collection: "Document reminder",
  application_submission: "Application reminder",
  interview_prep: "Interview prep",
  visa_filing: "Visa reminder",
  fee_reminder: "Fee reminder",
  custom: "Task",
}

const LEAD_STATUS_LABELS: Record<string, string> = {
  new: "New",
  contacted: "Contacted",
  counselling_scheduled: "Counselling Scheduled",
  counselling_done: "Counselling Completed",
  counselling_completed: "Counselling Completed",
  interested: "Interested",
  shortlisting_in_progress: "Counselling Completed",
  application_started: "Application Started",
  converted: "Converted to Student",
  enrolled: "Enrolled",
  not_interested: "Not Interested",
  lost: "Lost",
}

const DOC_STATUS_LABELS: Record<string, string> = {
  requested: "Requested",
  under_review: "Under Review",
  rejected: "Rejected",
}

const STAGE_BUCKETS: { key: string; label: string; statuses: string[]; color: string }[] = [
  {
    key: "prep",
    label: "Preparation",
    statuses: ["university_shortlisted", "documents_pending", "ready_to_apply"],
    color: "bg-[var(--pw-ink)]",
  },
  {
    key: "review",
    label: "Review & submission",
    statuses: ["application_submitted", "under_university_review"],
    color: "bg-[var(--pw-info)]",
  },
  {
    key: "offer",
    label: "Offers received",
    statuses: ["conditional_offer_received", "unconditional_offer_received"],
    color: "bg-[var(--pw-orange)]",
  },
  {
    key: "visa",
    label: "Deposit & visa",
    statuses: ["deposit_pending", "fee_deposit_paid", "cas_i20_issued", "visa_applied"],
    color: "bg-[var(--pw-warning)]",
  },
  {
    key: "done",
    label: "Completed / closed",
    statuses: ["visa_approved_enrolled", "rejected", "withdrawn"],
    color: "bg-[var(--pw-success)]",
  },
]

export function DashboardClientView() {
  const router = useRouter()
  const { profile } = useAdminProfile()

  const [mounted, setMounted] = React.useState(false)
  const [loading, setLoading] = React.useState(true)
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)
  const [identityIds, setIdentityIds] = React.useState<string[]>([])
  const [isOwner, setIsOwner] = React.useState(true)
  const [scope, setScope] = React.useState<"mine" | "all">("all")
  const [todayLabel, setTodayLabel] = React.useState("")
  const [greeting, setGreeting] = React.useState("Welcome back")
  const [busyKey, setBusyKey] = React.useState<string | null>(null)

  const [tasks, setTasks] = React.useState<RawTask[]>([])
  const [appointments, setAppointments] = React.useState<RawAppointment[]>([])
  const [leads, setLeads] = React.useState<RawLead[]>([])
  const [students, setStudents] = React.useState<RawStudent[]>([])
  const [applications, setApplications] = React.useState<RawApplication[]>([])
  const [documents, setDocuments] = React.useState<RawDocument[]>([])
  const [payments, setPayments] = React.useState<RawPayment[]>([])

  // Quick actions & table state
  const [leadSearch, setLeadSearch] = React.useState("")
  const [leadStatusFilter, setLeadStatusFilter] = React.useState("ALL")
  const [apptModalOpen, setApptModalOpen] = React.useState(false)
  const [newLeadOpen, setNewLeadOpen] = React.useState(false)
  const [savingLead, setSavingLead] = React.useState(false)
  const [newLeadError, setNewLeadError] = React.useState<string | null>(null)
  const [newLeadForm, setNewLeadForm] = React.useState({
    fullName: "",
    phone: "",
    email: "",
    destination: "United Kingdom",
    course: "",
    source: "Walk-in / Referral",
    priority: "medium",
  })

  const loadTodayData = React.useCallback(async () => {
    setErrorMsg(null)
    const supabase = createClient()
    const todayKey = toIstDateKey(new Date())
    setTodayLabel(formatIstDate(new Date()))
    setGreeting(getIstGreeting())

    try {
      const { data: userData } = await supabase.auth.getUser()
      const currentUid = userData?.user?.id || null
      const ids: string[] = []
      if (currentUid) {
        ids.push(currentUid)
        const { data: profileRow } = await supabase
          .from("profiles")
          .select("id, role")
          .or(`auth_user_id.eq.${currentUid},id.eq.${currentUid}`)
          .maybeSingle()
        if (profileRow?.id && !ids.includes(profileRow.id)) {
          ids.push(profileRow.id)
        }
        const roleLower = (profileRow?.role || "").toLowerCase()
        const ownerCheck =
          roleLower === "super admin" || roleLower === "admin" || roleLower === "owner" || !roleLower
        setIsOwner(ownerCheck)
        if (!ownerCheck) setScope("mine")
      }
      setIdentityIds(ids)

      const [tasksRes, apptsRes, leadsRes, studentsRes, appsRes, docsRes, paymentsRes] =
        await Promise.all([
          supabase
            .from("tasks")
            .select(
              "id, title, due_date, status, category, assigned_to, student_id, lead_id, students(first_name, last_name), leads(full_name)"
            )
            .neq("status", "completed")
            .order("due_date", { ascending: true }),
          supabase
            .from("appointments")
            .select(
              "id, scheduled_at, appointment_type, mode, status, notes, counsellor_id, student_id, lead_id, profiles(full_name), students(first_name, last_name), leads(full_name)"
            )
            .neq("status", "cancelled")
            .order("scheduled_at", { ascending: true }),
          supabase
            .from("leads")
            .select(
              "id, full_name, destination, course, email, phone, status, assigned_counsellor, created_at, profiles(full_name)"
            )
            .order("created_at", { ascending: false }),
          supabase
            .from("students")
            .select("id, status, assigned_counsellor, created_at"),
          supabase
            .from("applications")
            .select("id, status, assigned_counsellor"),
          supabase
            .from("documents")
            .select(
              "id, file_name, category, status, student_id, created_at, students(first_name, last_name, assigned_counsellor)"
            )
            .eq("pending_local_delete", false)
            .in("status", ["requested", "under_review", "rejected"])
            .order("created_at", { ascending: false }),
          supabase
            .from("payments")
            .select(
              "id, total_amount, paid_amount, status, student_id, students(assigned_counsellor)"
            )
            .in("status", ["pending", "partial", "overdue"]),
        ])

      const firstErr =
        tasksRes.error ||
        apptsRes.error ||
        leadsRes.error ||
        studentsRes.error ||
        appsRes.error ||
        docsRes.error ||
        paymentsRes.error

      if (firstErr) {
        setErrorMsg(firstErr.message)
      }

      // Tasks (overdue or today)
      const mappedTasks: RawTask[] = []
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      for (const t of (tasksRes.data || []) as any[]) {
        if (!t.due_date) continue
        const dueKey = toIstDateKey(t.due_date)
        if (!dueKey || dueKey > todayKey) continue
        const studentName = t.students
          ? `${t.students.first_name || ""} ${t.students.last_name || ""}`.trim()
          : ""
        const entityName = studentName || t.leads?.full_name || "General"
        mappedTasks.push({
          id: t.id,
          title: t.title || "Task",
          dueDate: t.due_date,
          dueKey,
          isOverdue: dueKey < todayKey,
          isDueToday: dueKey === todayKey,
          category: TASK_CATEGORY_LABELS[t.category] || "Task",
          entityName,
          href: t.student_id ? `/students/${t.student_id}` : t.lead_id ? `/leads/${t.lead_id}` : "/tasks",
          assignedTo: t.assigned_to || null,
        })
      }
      setTasks(mappedTasks)

      // Today's appointments
      const mappedAppts: RawAppointment[] = []
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      for (const a of (apptsRes.data || []) as any[]) {
        if (!a.scheduled_at) continue
        if (toIstDateKey(a.scheduled_at) !== todayKey) continue
        const studentName = a.students
          ? `${a.students.first_name || ""} ${a.students.last_name || ""}`.trim()
          : a.leads?.full_name || a.notes?.split(" — ")[0] || "Unlinked client"
        mappedAppts.push({
          id: a.id,
          scheduledAt: a.scheduled_at,
          timeLabel: formatIstTime(a.scheduled_at),
          studentName,
          counsellorName: a.profiles?.full_name || "Unassigned",
          counsellorId: a.counsellor_id || null,
          mode: a.mode || "Office In-Person",
          status: a.status || "scheduled",
          href: a.student_id
            ? `/students/${a.student_id}`
            : a.lead_id
            ? `/leads/${a.lead_id}`
            : "/appointments",
        })
      }
      setAppointments(mappedAppts)

      // Leads
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const mappedLeads: RawLead[] = ((leadsRes.data || []) as any[]).map((l) => {
        const statusDb = (l.status || "new").toLowerCase()
        return {
          id: l.id,
          fullName: l.full_name || "Prospective Student",
          destination: l.destination || "—",
          course: l.course || "—",
          email: l.email || "",
          phone: l.phone || "",
          statusDb,
          statusLabel: LEAD_STATUS_LABELS[statusDb] || l.status || "New",
          counsellorName: l.profiles?.full_name || "Unassigned",
          assignedCounsellor: l.assigned_counsellor || null,
          createdAt: l.created_at || "",
          dateLabel: l.created_at ? formatIstDate(l.created_at) : "—",
        }
      })
      setLeads(mappedLeads)

      // Students
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setStudents(((studentsRes.data || []) as any[]).map((s) => ({
        id: s.id,
        status: (s.status || "active").toLowerCase(),
        assignedCounsellor: s.assigned_counsellor || null,
        createdAt: s.created_at || "",
      })))

      // Applications
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setApplications(((appsRes.data || []) as any[]).map((a) => ({
        id: a.id,
        status: (a.status || "university_shortlisted").toLowerCase(),
        assignedCounsellor: a.assigned_counsellor || null,
      })))

      // Documents
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setDocuments(((docsRes.data || []) as any[]).map((d) => {
        const stuName = d.students
          ? `${d.students.first_name || ""} ${d.students.last_name || ""}`.trim()
          : "Student"
        return {
          id: d.id,
          title: d.file_name || d.category || "Document",
          studentName: stuName || "Student",
          statusDb: d.status || "requested",
          statusLabel: DOC_STATUS_LABELS[d.status] || "Pending",
          studentId: d.student_id || null,
          counsellorId: d.students?.assigned_counsellor || null,
          href: d.student_id ? `/students/${d.student_id}` : "/students?tab=pending-documents",
        }
      }))

      // Payments
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      setPayments(((paymentsRes.data || []) as any[]).map((p) => ({
        id: p.id,
        totalAmount: Number(p.total_amount || 0),
        paidAmount: Number(p.paid_amount || 0),
        status: p.status || "pending",
        counsellorId: p.students?.assigned_counsellor || null,
      })))
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load Today data")
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    setMounted(true)
    loadTodayData()
  }, [loadTodayData])

  const effectiveScope = isOwner ? scope : "mine"
  const matchesMine = React.useCallback(
    (ownerId: string | null) =>
      effectiveScope === "all" || identityIds.length === 0
        ? true
        : Boolean(ownerId && identityIds.includes(ownerId)),
    [effectiveScope, identityIds]
  )

  const scopedTasks = React.useMemo(
    () => tasks.filter((t) => matchesMine(t.assignedTo)),
    [tasks, matchesMine]
  )
  const overdueTasks = React.useMemo(
    () => scopedTasks.filter((t) => t.isOverdue),
    [scopedTasks]
  )
  const dueTodayCount = React.useMemo(
    () => scopedTasks.filter((t) => t.isDueToday).length,
    [scopedTasks]
  )

  const scopedAppointments = React.useMemo(
    () => appointments.filter((a) => matchesMine(a.counsellorId)),
    [appointments, matchesMine]
  )
  const scopedLeads = React.useMemo(
    () => leads.filter((l) => matchesMine(l.assignedCounsellor)),
    [leads, matchesMine]
  )
  const scopedStudents = React.useMemo(
    () => students.filter((s) => matchesMine(s.assignedCounsellor)),
    [students, matchesMine]
  )
  const scopedApps = React.useMemo(
    () => applications.filter((a) => matchesMine(a.assignedCounsellor)),
    [applications, matchesMine]
  )
  const scopedDocs = React.useMemo(
    () => documents.filter((d) => matchesMine(d.counsellorId)),
    [documents, matchesMine]
  )
  const scopedPayments = React.useMemo(
    () => payments.filter((p) => matchesMine(p.counsellorId)),
    [payments, matchesMine]
  )

  // Stat cards metrics (100% real)
  const newEnquiriesCount = React.useMemo(
    () => scopedLeads.filter((l) => l.statusDb === "new").length,
    [scopedLeads]
  )
  const activeStudentsCount = React.useMemo(
    () =>
      scopedStudents.filter((s) =>
        ["active", "enrolled", "visa_approved", "pre_departure"].includes(s.status)
      ).length,
    [scopedStudents]
  )
  const openApplicationsCount = React.useMemo(
    () =>
      scopedApps.filter(
        (a) => !["visa_approved_enrolled", "rejected", "withdrawn"].includes(a.status)
      ).length,
    [scopedApps]
  )
  const paymentsDueTotal = React.useMemo(
    () =>
      scopedPayments.reduce(
        (sum, p) => sum + Math.max(0, p.totalAmount - p.paidAmount),
        0
      ),
    [scopedPayments]
  )

  // 6-month Enquiries & Enrolments Chart
  const monthlySeries = React.useMemo(() => {
    const buckets: Record<string, { month: string; enquiries: number; enrolments: number }> = {}
    const orderedKeys: string[] = []
    const now = new Date()
    for (let i = 5; i >= 0; i--) {
      const d = subMonths(now, i)
      const key = toIstMonthKey(d)
      orderedKeys.push(key)
      buckets[key] = { month: format(d, "MMM"), enquiries: 0, enrolments: 0 }
    }
    for (const l of scopedLeads) {
      if (!l.createdAt) continue
      const k = toIstMonthKey(l.createdAt)
      if (buckets[k]) buckets[k].enquiries += 1
    }
    for (const s of scopedStudents) {
      if (!s.createdAt) continue
      const k = toIstMonthKey(s.createdAt)
      if (buckets[k]) buckets[k].enrolments += 1
    }
    return orderedKeys.map((k) => buckets[k])
  }, [scopedLeads, scopedStudents])

  const hasMonthlyChartData = React.useMemo(
    () => monthlySeries.some((m) => m.enquiries > 0 || m.enrolments > 0),
    [monthlySeries]
  )

  // Applications by stage
  const stageBreakdown = React.useMemo(() => {
    const total = scopedApps.length
    return STAGE_BUCKETS.map((b) => {
      const count = scopedApps.filter((a) => b.statuses.includes(a.status)).length
      const pct = total > 0 ? Math.round((count / total) * 100) : 0
      return { ...b, count, pct }
    })
  }, [scopedApps])

  // Recent leads table rows
  const filteredRecentLeads = React.useMemo(() => {
    const q = leadSearch.trim().toLowerCase()
    return scopedLeads.filter((l) => {
      const matchSearch =
        !q ||
        l.fullName.toLowerCase().includes(q) ||
        l.destination.toLowerCase().includes(q) ||
        l.course.toLowerCase().includes(q) ||
        l.counsellorName.toLowerCase().includes(q) ||
        l.phone.toLowerCase().includes(q)
      const matchStatus = leadStatusFilter === "ALL" || l.statusLabel === leadStatusFilter
      return matchSearch && matchStatus
    })
  }, [scopedLeads, leadSearch, leadStatusFilter])

  const availableLeadStatuses = React.useMemo(
    () => Array.from(new Set(scopedLeads.map((l) => l.statusLabel))).sort(),
    [scopedLeads]
  )

  // Mutations
  const handleCompleteTask = async (taskId: string) => {
    setBusyKey(`task:${taskId}`)
    const supabase = createClient()
    const { error } = await supabase
      .from("tasks")
      .update({ status: "completed", updated_at: new Date().toISOString() })
      .eq("id", taskId)
    setBusyKey(null)
    if (error) {
      pwToast.error("Failed to complete task", error.message)
      return
    }
    setTasks((prev) => prev.filter((t) => t.id !== taskId))
    pwToast.success("Task marked completed")
  }

  const handleCompleteAppointment = async (aptId: string) => {
    setBusyKey(`apt:${aptId}`)
    const supabase = createClient()
    const { error } = await supabase
      .from("appointments")
      .update({ status: "completed", updated_at: new Date().toISOString() })
      .eq("id", aptId)
    setBusyKey(null)
    if (error) {
      pwToast.error("Failed to update appointment", error.message)
      return
    }
    setAppointments((prev) =>
      prev.map((a) => (a.id === aptId ? { ...a, status: "completed" } : a))
    )
    pwToast.success("Appointment marked completed")
  }

  const handleApproveDoc = async (doc: RawDocument) => {
    setBusyKey(`doc:${doc.id}`)
    const supabase = createClient()
    const { error } = await supabase
      .from("documents")
      .update({ status: "approved", is_verified: true, updated_at: new Date().toISOString() })
      .eq("id", doc.id)
    if (error) {
      setBusyKey(null)
      pwToast.error("Failed to approve document", error.message)
      return
    }
    if (doc.studentId) {
      await recalculateStudentDocumentProgress(doc.studentId)
    }
    setBusyKey(null)
    setDocuments((prev) => prev.filter((d) => d.id !== doc.id))
    pwToast.success("Document approved")
  }

  const handleMarkLeadContacted = async (e: React.MouseEvent, leadId: string) => {
    e.stopPropagation()
    setBusyKey(`lead:${leadId}`)
    const supabase = createClient()
    const now = new Date().toISOString()
    const { error } = await supabase
      .from("leads")
      .update({ status: "contacted", last_contacted_at: now, updated_at: now })
      .eq("id", leadId)
    setBusyKey(null)
    if (error) {
      pwToast.error("Failed to update enquiry", error.message)
      return
    }
    setLeads((prev) =>
      prev.map((l) =>
        l.id === leadId ? { ...l, statusDb: "contacted", statusLabel: "Contacted" } : l
      )
    )
    pwToast.success("Marked as Contacted")
  }

  const handleCreateLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newLeadForm.fullName.trim() || !newLeadForm.phone.trim()) {
      setNewLeadError("Full name and contact number are required.")
      return
    }
    setNewLeadError(null)
    setSavingLead(true)
    try {
      const supabase = createClient()
      const { error } = await supabase.from("leads").insert([
        {
          full_name: newLeadForm.fullName.trim(),
          phone: newLeadForm.phone.trim(),
          email: newLeadForm.email.trim() || null,
          destination: newLeadForm.destination,
          course: newLeadForm.course.trim() || "",
          lead_source: newLeadForm.source,
          priority: newLeadForm.priority,
          status: "new",
          assigned_counsellor: identityIds[0] || null,
        },
      ])
      if (error) {
        setNewLeadError(toFriendlyErrorMessage(error, "Could not save lead. Please check the fields and try again."))
        return
      }
      pwToast.success("New lead saved")
      setNewLeadOpen(false)
      setNewLeadForm({
        fullName: "",
        phone: "",
        email: "",
        destination: "United Kingdom",
        course: "",
        source: "Walk-in / Referral",
        priority: "medium",
      })
      await loadTodayData()
    } finally {
      setSavingLead(false)
    }
  }

  const recentLeadColumns: PwColumn<RawLead>[] = [
    {
      key: "fullName",
      header: "Applicant",
      sortable: true,
      sortValue: (r) => r.fullName,
      cell: (r) => (
        <div className="min-w-0">
          <p className="font-semibold text-[var(--pw-ink)] truncate max-w-[190px]">
            {r.fullName}
          </p>
          <p className="text-[12px] text-[var(--pw-ink-secondary)] truncate max-w-[190px]">
            {r.destination} · {r.course}
          </p>
        </div>
      ),
    },
    {
      key: "statusLabel",
      header: "Status",
      sortable: true,
      sortValue: (r) => r.statusLabel,
      cell: (r) => <PwStatusBadge status={r.statusLabel} />,
    },
    {
      key: "counsellorName",
      header: "Counsellor",
      sortable: true,
      sortValue: (r) => r.counsellorName,
      cell: (r) => (
        <span className="text-[13px] text-[var(--pw-ink-secondary)]">{r.counsellorName}</span>
      ),
    },
    {
      key: "dateLabel",
      header: "Date",
      align: "right",
      sortable: true,
      sortValue: (r) => r.createdAt,
      cell: (r) => (
        <div className="flex items-center justify-end gap-2">
          {r.statusDb === "new" && (
            <PwButton
              type="button"
              variant="secondary"
              size="sm"
              loading={busyKey === `lead:${r.id}`}
              onClick={(e) => handleMarkLeadContacted(e, r.id)}
            >
              Contacted
            </PwButton>
          )}
          <span className="text-[13px] text-[var(--pw-ink-secondary)] whitespace-nowrap">
            {r.dateLabel}
          </span>
        </div>
      ),
    },
  ]

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-10 min-w-0">
      {/* Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] sm:text-[30px] font-bold tracking-tight text-[var(--pw-ink)] leading-tight">
            {greeting}, {profile.name || "Owner"}
          </h1>
          <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-1 tabular-nums">
            {todayLabel || "India Standard Time"} · Stay on top of follow-ups, applications and student work.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {isOwner && (
            <PwTabs
              ariaLabel="Work scope filter"
              value={scope}
              onValueChange={setScope}
              items={[
                { value: "mine", label: "My work" },
                { value: "all", label: "All team" },
              ]}
            />
          )}
        </div>
      </div>

      {errorMsg && (
        <PwErrorState
          title="Some Today queries could not load"
          message={errorMsg}
          onRetry={loadTodayData}
        />
      )}

      {/* TOP BENTO ROW */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* LEFT CARD: Follow-ups count, Quick Action Buttons, Overdue Tasks & Pending Documents */}
        <section className="lg:col-span-5 xl:col-span-4 rounded-[var(--pw-radius-card)] bg-[var(--pw-surface)] border border-[var(--pw-border)] shadow-[var(--pw-shadow-card)] p-5 flex flex-col gap-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] font-medium text-[var(--pw-ink-secondary)]">
                Today&apos;s follow-ups
              </p>
              <Link
                href="/tasks?filter=followups"
                className="text-[12px] font-semibold text-[var(--pw-ink)] hover:text-[var(--pw-orange)] transition-colors"
              >
                View all
              </Link>
            </div>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="text-[36px] font-bold tracking-tight text-[var(--pw-ink)] tabular-nums leading-none">
                {loading ? "—" : scopedTasks.length}
              </span>
              <span className="text-[12px] text-[var(--pw-ink-secondary)] tabular-nums">
                {overdueTasks.length} overdue · {dueTodayCount} due today
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mt-4">
              <PwButton
                type="button"
                variant="primary"
                size="md"
                onClick={() => setNewLeadOpen(true)}
                className="w-full"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>New lead</span>
              </PwButton>
              <PwButton
                type="button"
                variant="secondary"
                size="md"
                onClick={() => setApptModalOpen(true)}
                className="w-full"
              >
                <Calendar className="h-4 w-4" aria-hidden="true" />
                <span>Book appointment</span>
              </PwButton>
            </div>
          </div>

          {/* Overdue tasks sub-list */}
          <div className="pt-4 border-t border-[var(--pw-border)] space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-semibold text-[var(--pw-ink)]">
                Overdue tasks ({overdueTasks.length})
              </h2>
              <Link
                href="/tasks"
                className="text-[12px] font-medium text-[var(--pw-ink-secondary)] hover:text-[var(--pw-ink)]"
              >
                All tasks
              </Link>
            </div>
            {loading ? (
              <div className="text-[12px] text-[var(--pw-ink-secondary)] py-2">Loading tasks...</div>
            ) : overdueTasks.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-[var(--pw-border)] bg-[var(--pw-surface-subtle)] px-3.5 py-3 flex items-center gap-2.5 text-[12px] text-[var(--pw-ink-secondary)]">
                <CheckCircle2 className="h-4 w-4 text-[var(--pw-success)] shrink-0" aria-hidden="true" />
                <span>No overdue tasks right now.</span>
              </div>
            ) : (
              <ul className="space-y-2">
                {overdueTasks.slice(0, 3).map((t) => (
                  <li
                    key={t.id}
                    className="flex items-center justify-between gap-2.5 rounded-[14px] border border-[var(--pw-border)] bg-[var(--pw-surface-subtle)] px-3 py-2"
                  >
                    <Link href={t.href} className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium text-[var(--pw-ink)] truncate">
                        {t.title}
                      </p>
                      <p className="text-[11px] text-[var(--pw-danger)] truncate tabular-nums">
                        {t.entityName} · Due {formatIstDate(t.dueDate)}
                      </p>
                    </Link>
                    <PwButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      loading={busyKey === `task:${t.id}`}
                      onClick={() => handleCompleteTask(t.id)}
                    >
                      Done
                    </PwButton>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Pending documents sub-list */}
          <div className="pt-4 border-t border-[var(--pw-border)] space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-semibold text-[var(--pw-ink)]">
                Pending documents ({scopedDocs.length})
              </h2>
              <Link
                href="/students?tab=pending-documents"
                className="text-[12px] font-medium text-[var(--pw-ink-secondary)] hover:text-[var(--pw-ink)]"
              >
                All docs
              </Link>
            </div>
            {loading ? (
              <div className="text-[12px] text-[var(--pw-ink-secondary)] py-2">Loading documents...</div>
            ) : scopedDocs.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-[var(--pw-border)] bg-[var(--pw-surface-subtle)] px-3.5 py-3 flex items-center gap-2.5 text-[12px] text-[var(--pw-ink-secondary)]">
                <FileWarning className="h-4 w-4 text-[var(--pw-ink-muted)] shrink-0" aria-hidden="true" />
                <span>All student documents are clear.</span>
              </div>
            ) : (
              <ul className="space-y-2">
                {scopedDocs.slice(0, 3).map((d) => (
                  <li
                    key={d.id}
                    className="flex items-center justify-between gap-2.5 rounded-[14px] border border-[var(--pw-border)] bg-[var(--pw-surface-subtle)] px-3 py-2"
                  >
                    <Link href={d.href} className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium text-[var(--pw-ink)] truncate">
                        {d.title}
                      </p>
                      <p className="text-[11px] text-[var(--pw-ink-secondary)] truncate">
                        {d.studentName} · {d.statusLabel}
                      </p>
                    </Link>
                    {d.statusDb === "under_review" ? (
                      <PwButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        loading={busyKey === `doc:${d.id}`}
                        onClick={() => handleApproveDoc(d)}
                      >
                        Approve
                      </PwButton>
                    ) : (
                      <Link
                        href={d.href}
                        className="text-[12px] font-semibold text-[var(--pw-ink)] hover:text-[var(--pw-orange)] px-2 py-1"
                      >
                        Open
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* MIDDLE: 4 Stat Cards */}
        <section className="lg:col-span-7 xl:col-span-4 grid grid-cols-1 sm:grid-cols-2 gap-4 content-start">
          {loading ? (
            <>
              <PwStatCardSkeleton />
              <PwStatCardSkeleton />
              <PwStatCardSkeleton />
              <PwStatCardSkeleton />
            </>
          ) : (
            <>
              <PwStatCard
                variant="orange"
                title="New enquiries"
                value={newEnquiriesCount}
                subtitle="Uncontacted leads"
                icon={Inbox}
              />
              <PwStatCard
                title="Active students"
                value={activeStudentsCount}
                subtitle="Active & in-progress"
                icon={GraduationCap}
              />
              <PwStatCard
                title="Open applications"
                value={openApplicationsCount}
                subtitle="In university pipeline"
                icon={FileText}
              />
              <PwStatCard
                title="Payments due"
                value={`₹${paymentsDueTotal.toLocaleString("en-IN")}`}
                subtitle={`${scopedPayments.length} unpaid invoice${scopedPayments.length === 1 ? "" : "s"}`}
                icon={CreditCard}
              />
            </>
          )}
        </section>

        {/* RIGHT: Monthly Enquiries & Enrolments Chart */}
        <section className="lg:col-span-12 xl:col-span-4 rounded-[var(--pw-radius-card)] bg-[var(--pw-surface)] border border-[var(--pw-border)] shadow-[var(--pw-shadow-card)] p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--pw-ink)]">
                Enquiries &amp; enrolments
              </h2>
              <p className="text-[12px] text-[var(--pw-ink-secondary)] mt-0.5">
                Last 6 months from leads &amp; students
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-medium text-[var(--pw-ink-secondary)] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--pw-orange)]" />
                Enquiries
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--pw-ink)]" />
                Students
              </span>
            </div>
          </div>

          {!mounted || loading ? (
            <div className="h-[240px] w-full rounded-[14px] bg-[var(--pw-surface-subtle)] animate-pulse" />
          ) : !hasMonthlyChartData ? (
            <PwEmptyState
              icon={BarChart3}
              title="No monthly trend data yet"
              description="Enquiry and student creation counts over the last 6 months will render here."
              className="border-0 shadow-none py-10"
            />
          ) : (
            <div className="h-[240px] w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySeries} margin={{ top: 8, right: 6, left: -22, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E6E4DD" />
                  <XAxis
                    dataKey="month"
                    stroke="#5C5950"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#5C5950"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      border: "1px solid #E6E4DD",
                      borderRadius: "14px",
                      color: "#1C1B17",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="enquiries"
                    name="Enquiries"
                    fill="#F05A28"
                    radius={[6, 6, 0, 0]}
                    barSize={16}
                  />
                  <Bar
                    dataKey="enrolments"
                    name="Students"
                    fill="#1C1B17"
                    radius={[6, 6, 0, 0]}
                    barSize={16}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* BOTTOM BENTO ROW */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* BOTTOM LEFT: Applications by Stage + Today's Appointments */}
        <div className="lg:col-span-5 space-y-5">
          {/* Applications by stage */}
          <section className="rounded-[var(--pw-radius-card)] bg-[var(--pw-surface)] border border-[var(--pw-border)] shadow-[var(--pw-shadow-card)] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[16px] font-semibold text-[var(--pw-ink)]">
                  Applications by stage
                </h2>
                <p className="text-[12px] text-[var(--pw-ink-secondary)]">
                  {scopedApps.length} total application{scopedApps.length === 1 ? "" : "s"}
                </p>
              </div>
              <Link
                href="/applications"
                className="text-[12px] font-semibold text-[var(--pw-ink)] hover:text-[var(--pw-orange)]"
              >
                Open pipeline
              </Link>
            </div>

            {loading ? (
              <div className="space-y-3 py-2">
                <div className="h-3 rounded-full bg-[var(--pw-surface-muted)] animate-pulse" />
                <div className="h-3 rounded-full bg-[var(--pw-surface-muted)] animate-pulse" />
                <div className="h-3 rounded-full bg-[var(--pw-surface-muted)] animate-pulse" />
              </div>
            ) : scopedApps.length === 0 ? (
              <PwEmptyState
                icon={FileText}
                title="No applications yet"
                description="University applications grouped by stage will appear here once created."
                className="border-0 shadow-none py-8"
              />
            ) : (
              <div className="space-y-3">
                {stageBreakdown.map((st) => (
                  <div key={st.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-[var(--pw-ink)]">{st.label}</span>
                      <span className="text-[var(--pw-ink-secondary)] tabular-nums">
                        <strong className="text-[var(--pw-ink)]">{st.count}</strong> ({st.pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-[9999px] bg-[var(--pw-surface-muted)] overflow-hidden">
                      <div
                        className={`h-full rounded-[9999px] ${st.color}`}
                        style={{ width: `${st.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Today's appointments */}
          <section className="rounded-[var(--pw-radius-card)] bg-[var(--pw-surface)] border border-[var(--pw-border)] shadow-[var(--pw-shadow-card)] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[16px] font-semibold text-[var(--pw-ink)]">
                  Today&apos;s appointments ({scopedAppointments.length})
                </h2>
                <p className="text-[12px] text-[var(--pw-ink-secondary)]">
                  Counselling sessions scheduled for today
                </p>
              </div>
              <Link
                href="/appointments"
                className="text-[12px] font-semibold text-[var(--pw-ink)] hover:text-[var(--pw-orange)]"
              >
                Calendar
              </Link>
            </div>

            {loading ? (
              <div className="text-[12px] text-[var(--pw-ink-secondary)] py-3">
                Loading appointments...
              </div>
            ) : scopedAppointments.length === 0 ? (
              <PwEmptyState
                icon={Calendar}
                title="No appointments today"
                description="Book a student or parent counselling session from the top left."
                className="border-0 shadow-none py-8"
              />
            ) : (
              <ul className="space-y-2.5">
                {scopedAppointments.map((apt) => (
                  <li
                    key={apt.id}
                    className="flex items-center justify-between gap-3 rounded-[14px] border border-[var(--pw-border)] bg-[var(--pw-surface-subtle)] px-3.5 py-2.5"
                  >
                    <Link href={apt.href} className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-bold text-[var(--pw-ink)] tabular-nums shrink-0">
                          {apt.timeLabel}
                        </span>
                        <span className="text-[13px] font-semibold text-[var(--pw-ink)] truncate">
                          {apt.studentName}
                        </span>
                      </div>
                      <p className="text-[12px] text-[var(--pw-ink-secondary)] truncate mt-0.5">
                        {apt.counsellorName} · {apt.mode}
                      </p>
                    </Link>

                    {apt.status === "completed" ? (
                      <PwStatusBadge status="Completed" />
                    ) : (
                      <PwButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        loading={busyKey === `apt:${apt.id}`}
                        onClick={() => handleCompleteAppointment(apt.id)}
                      >
                        Complete
                      </PwButton>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* BOTTOM RIGHT: Recent Leads Table */}
        <div className="lg:col-span-7">
          {loading ? (
            <div className="rounded-[var(--pw-radius-card)] border border-[var(--pw-border)] bg-[var(--pw-surface)] shadow-[var(--pw-shadow-card)]">
              <PwTableSkeleton rows={6} columns={4} />
            </div>
          ) : (
            <PwDataTable
              title="Recent leads"
              subtitle="Click any lead row to open their full profile"
              columns={recentLeadColumns}
              data={filteredRecentLeads}
              getRowId={(r) => r.id}
              error={errorMsg}
              onRetry={loadTodayData}
              pageSize={6}
              onRowClick={(r) => router.push(`/leads/${r.id}`)}
              emptyTitle="No leads match your filters"
              emptyDescription="Clear search filters or add a new lead using the button above."
              emptyActionLabel={leadSearch || leadStatusFilter !== "ALL" ? "Reset filters" : "New lead"}
              onEmptyAction={() => {
                if (leadSearch || leadStatusFilter !== "ALL") {
                  setLeadSearch("")
                  setLeadStatusFilter("ALL")
                } else {
                  setNewLeadOpen(true)
                }
              }}
              toolbar={
                <div className="flex flex-wrap items-center gap-2">
                  <div className="w-44 sm:w-52">
                    <PwInput
                      value={leadSearch}
                      onChange={(e) => setLeadSearch(e.target.value)}
                      placeholder="Search leads..."
                      aria-label="Search recent leads"
                      leftIcon={<Search className="h-4 w-4" />}
                    />
                  </div>
                  <div className="w-40">
                    <PwSelect
                      aria-label="Filter recent leads by status"
                      value={leadStatusFilter}
                      onChange={(e) => setLeadStatusFilter(e.target.value)}
                    >
                      <option value="ALL">All statuses</option>
                      {availableLeadStatuses.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </PwSelect>
                  </div>
                </div>
              }
            />
          )}
        </div>
      </div>

      {/* Book Appointment Modal */}
      <AppointmentFormModal
        open={apptModalOpen}
        onOpenChange={setApptModalOpen}
        onCreated={() => {
          loadTodayData()
        }}
      />

      {/* New Lead Modal */}
      <PwModal
        open={newLeadOpen}
        onOpenChange={setNewLeadOpen}
        title="New Lead"
        description="Save a walk-in, phone, or referral enquiry directly to Supabase."
        footer={
          <>
            <PwButton
              type="button"
              variant="secondary"
              onClick={() => setNewLeadOpen(false)}
              disabled={savingLead}
            >
              Cancel
            </PwButton>
            <PwButton type="submit" form="today-new-lead-form" variant="primary" loading={savingLead}>
              Save Lead
            </PwButton>
          </>
        }
      >
        <form id="today-new-lead-form" onSubmit={handleCreateLeadSubmit} className="space-y-4">
          {newLeadError && <PwErrorState message={newLeadError} />}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <PwInput
              label="Full name *"
              required
              placeholder="Student full name"
              value={newLeadForm.fullName}
              onChange={(e) => setNewLeadForm((p) => ({ ...p, fullName: e.target.value }))}
            />
            <PwInput
              label="Contact number *"
              required
              type="tel"
              placeholder="+91 98765 43210"
              value={newLeadForm.phone}
              onChange={(e) => setNewLeadForm((p) => ({ ...p, phone: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <PwInput
              label="Email (optional)"
              type="email"
              placeholder="student@example.com"
              value={newLeadForm.email}
              onChange={(e) => setNewLeadForm((p) => ({ ...p, email: e.target.value }))}
            />
            <PwSelect
              label="Preferred destination"
              value={newLeadForm.destination}
              onChange={(e) => setNewLeadForm((p) => ({ ...p, destination: e.target.value }))}
            >
              <option value="United Kingdom">United Kingdom</option>
              <option value="Canada">Canada</option>
              <option value="United States">United States</option>
              <option value="Australia">Australia</option>
              <option value="Germany">Germany</option>
              <option value="Ireland">Ireland</option>
            </PwSelect>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <PwInput
              label="Interested course"
              placeholder="e.g. MSc Data Science"
              value={newLeadForm.course}
              onChange={(e) => setNewLeadForm((p) => ({ ...p, course: e.target.value }))}
            />
            <PwSelect
              label="Priority"
              value={newLeadForm.priority}
              onChange={(e) => setNewLeadForm((p) => ({ ...p, priority: e.target.value }))}
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
              <option value="urgent">Urgent</option>
            </PwSelect>
          </div>
        </form>
      </PwModal>
    </div>
  )
}
