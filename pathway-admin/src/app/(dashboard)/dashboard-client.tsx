"use client"

import * as React from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { useRouter } from "next/navigation"
import {
  Activity,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  FolderKanban,
  GraduationCap,
  IndianRupee,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { useAdminProfile } from "@/lib/profile/use-admin-profile"
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error"
import { LEAD_STATUS_DB_TO_UI, LEAD_STATUS_UI_TO_DB } from "@/lib/leads/lead-mapper"
import {
  getCachedAuthUser,
  getCachedQuery,
  invalidateCachePrefix,
  setCachedQuery,
} from "@/lib/cache/crm-cache"
import {
  PwButton,
  PwEmptyState,
  PwErrorState,
  PwInput,
  PwModal,
  PwSelect,
  PwSkeleton,
  PwStatCard,
  PwStatCardSkeleton,
  PwStatusBadge,
  pwToast,
} from "@/components/design-system"
import { LiquidCard } from "@/components/liquid/liquid-card"
import { cn } from "@/lib/utils"

const AppointmentFormModal = dynamic(
  () =>
    import("@/components/forms/appointment-form-modal").then(
      (mod) => mod.AppointmentFormModal
    ),
  { ssr: false }
)

type ScopeMode = "mine" | "all"
type FollowUpFilter = "all" | "tasks" | "sessions" | "uncontacted" | "documents"

interface TaskRow {
  id: string
  title: string
  due_date: string
  status: string
  category: string | null
  assigned_to: string | null
  student_id: string | null
  lead_id: string | null
  students?: { first_name?: string; last_name?: string } | null
  leads?: { full_name?: string } | null
}

interface AppointmentRow {
  id: string
  scheduled_at: string
  status: string
  appointment_type: string | null
  mode: string | null
  counsellor_id: string | null
  student_id: string | null
  lead_id: string | null
  students?: { first_name?: string; last_name?: string } | null
  leads?: { full_name?: string } | null
  profiles?: { full_name?: string } | null
}

interface LeadRow {
  id: string
  full_name: string
  destination: string | null
  course: string | null
  phone: string | null
  status: string
  assigned_counsellor: string | null
  created_at: string
  profiles?: { full_name?: string } | null
}

interface StudentRow {
  id: string
  status: string
  assigned_counsellor: string | null
  created_at: string
}

interface ApplicationRow {
  id: string
  application_ref: string | null
  course_name: string | null
  status: string
  assigned_counsellor: string | null
  students?: { first_name?: string; last_name?: string } | null
  universities?: { name?: string } | null
}

interface DocRow {
  id: string
  file_name: string
  category: string
  status: string
  student_id: string
  created_at: string
  students?: {
    first_name?: string
    last_name?: string
    assigned_counsellor?: string | null
  } | null
}

interface PaymentRow {
  id: string
  invoice_ref: string
  service_description: string
  total_amount: number
  paid_amount: number
  due_date: string | null
  payment_date: string | null
  status: string
  created_at: string
  student_id: string
  students?: {
    first_name?: string
    last_name?: string
    assigned_counsellor?: string | null
  } | null
}

interface AuditLogRow {
  id: string
  action: string
  entity_type: string
  entity_id: string
  actor_name: string
  details: Record<string, unknown> | null
  created_at: string
}

interface TimelineRow {
  id: string
  lead_id: string
  stage: string
  title: string
  description: string | null
  actor_name: string
  created_at: string
}

interface TodayCachePayload {
  userId: string
  isOwner: boolean
  tasks: TaskRow[]
  appointments: AppointmentRow[]
  leads: LeadRow[]
  students: StudentRow[]
  applications: ApplicationRow[]
  docs: DocRow[]
  payments: PaymentRow[]
  auditLogs: AuditLogRow[]
  timelineEvents: TimelineRow[]
}

const LEAD_DESTINATIONS = [
  "United Kingdom",
  "Canada",
  "United States",
  "Australia",
  "Ireland",
  "Germany",
  "New Zealand",
  "Europe",
]

function toIstDateKey(value: Date | string): string {
  const d = typeof value === "string" ? new Date(value) : value
  if (Number.isNaN(d.getTime())) return ""
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d)
  const y = parts.find((p) => p.type === "year")?.value ?? ""
  const m = parts.find((p) => p.type === "month")?.value ?? ""
  const day = parts.find((p) => p.type === "day")?.value ?? ""
  return `${y}-${m}-${day}`
}

function toIstMonthKey(value: Date | string): string {
  const key = toIstDateKey(value)
  return key ? key.slice(0, 7) : ""
}

function formatHeaderDate(value: Date): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
    .format(value)
    .toUpperCase()
}

function formatIstShortDate(value: string | null | undefined): string {
  if (!value) return "—"
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return "—"
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
  }).format(d)
}

function formatIstTime(value: string | null | undefined): string {
  if (!value) return "—"
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return "—"
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })
    .format(d)
    .toUpperCase()
}

function formatRelativeTime(isoDate: string): string {
  const ts = new Date(isoDate).getTime()
  if (Number.isNaN(ts)) return "Just now"
  const diffMin = Math.floor((Date.now() - ts) / 60_000)
  if (diffMin < 1) return "Just now"
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHours = Math.floor(diffMin / 60)
  if (diffHours < 24) return `${diffHours}h ago`
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays === 1) return "Yesterday"
  if (diffDays < 7) return `${diffDays}d ago`
  return formatIstShortDate(isoDate)
}

function getIstGreeting(): string {
  const hourStr = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    hour12: false,
  }).format(new Date())
  const hour = Number(hourStr)
  if (hour < 12) return "Good morning"
  if (hour < 17) return "Good afternoon"
  return "Good evening"
}

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`
}

function normalizeLeadStatus(status: string | null | undefined): string {
  const val = (status || "").trim()
  if (!val) return "New"
  const lower = val.toLowerCase()
  if (LEAD_STATUS_DB_TO_UI[lower]) return LEAD_STATUS_DB_TO_UI[lower]
  if (lower === "new") return "New"
  if (lower === "contacted") return "Contacted"
  if (lower === "counselling scheduled") return "Counselling Scheduled"
  if (lower === "counselling completed") return "Counselling Completed"
  if (lower === "interested") return "Interested"
  if (lower === "application started") return "Application Started"
  if (lower === "converted to student" || lower === "converted") return "Converted to Student"
  if (lower === "not interested") return "Not Interested"
  if (lower === "lost") return "Lost"
  return val
}

function formatPaymentBadgeStatus(status: string): string {
  const lower = (status || "").toLowerCase()
  if (lower === "paid") return "Paid"
  if (lower === "partial") return "Partial"
  if (lower === "overdue") return "Overdue"
  return "Pending"
}

function personDisplayName(
  student?: { first_name?: string; last_name?: string } | null,
  lead?: { full_name?: string } | null,
  fallback = "Unlinked record"
): string {
  if (student?.first_name || student?.last_name) {
    return `${student.first_name || ""} ${student.last_name || ""}`.trim()
  }
  if (lead?.full_name) return lead.full_name
  return fallback
}

interface UnifiedFollowUpItem {
  id: string
  kind: "tasks" | "sessions" | "uncontacted" | "documents"
  title: string
  subtitle: string
  personName: string
  dueLabel: string
  statusLabel: string
  href: string
  actionLabel?: string
  priorityScore: number
  onAction?: () => Promise<void>
}

export function DashboardClientView() {
  const router = useRouter()
  const { profile } = useAdminProfile()

  const [loading, setLoading] = React.useState(true)
  const [refreshing, setRefreshing] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [scope, setScope] = React.useState<ScopeMode>("all")
  const [followUpFilter, setFollowUpFilter] = React.useState<FollowUpFilter>("all")
  const [userId, setUserId] = React.useState<string | null>(null)
  const [isOwner, setIsOwner] = React.useState(false)

  const [tasks, setTasks] = React.useState<TaskRow[]>([])
  const [appointments, setAppointments] = React.useState<AppointmentRow[]>([])
  const [leads, setLeads] = React.useState<LeadRow[]>([])
  const [students, setStudents] = React.useState<StudentRow[]>([])
  const [applications, setApplications] = React.useState<ApplicationRow[]>([])
  const [docs, setDocs] = React.useState<DocRow[]>([])
  const [payments, setPayments] = React.useState<PaymentRow[]>([])
  const [auditLogs, setAuditLogs] = React.useState<AuditLogRow[]>([])
  const [timelineEvents, setTimelineEvents] = React.useState<TimelineRow[]>([])

  const [busyActionId, setBusyActionId] = React.useState<string | null>(null)
  const [appointmentModalOpen, setAppointmentModalOpen] = React.useState(false)
  const [leadModalOpen, setLeadModalOpen] = React.useState(false)
  const [creatingLead, setCreatingLead] = React.useState(false)
  const [leadForm, setLeadForm] = React.useState({
    full_name: "",
    phone: "",
    email: "",
    destination: "United Kingdom",
    course: "",
    notes: "",
  })

  const todayKey = React.useMemo(() => toIstDateKey(new Date()), [])
  const currentMonthKey = React.useMemo(() => toIstMonthKey(new Date()), [])
  const cacheKey = `today:overview:v2:${todayKey}`

  const applyPayload = React.useCallback((payload: TodayCachePayload) => {
    setUserId(payload.userId)
    setIsOwner(payload.isOwner)
    if (!payload.isOwner) {
      setScope("mine")
    }
    setTasks(payload.tasks)
    setAppointments(payload.appointments)
    setLeads(payload.leads)
    setStudents(payload.students)
    setApplications(payload.applications)
    setDocs(payload.docs)
    setPayments(payload.payments)
    setAuditLogs(payload.auditLogs)
    setTimelineEvents(payload.timelineEvents)
  }, [])

  const loadTodayData = React.useCallback(
    async (opts?: { forceRefresh?: boolean }) => {
      const cached = !opts?.forceRefresh ? getCachedQuery<TodayCachePayload>(cacheKey) : null
      if (cached) {
        applyPayload(cached.data)
        setError(null)
        setLoading(false)
        if (!cached.isStale) return
        setRefreshing(true)
      } else if (opts?.forceRefresh) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }

      setError(null)
      try {
        const supabase = createClient()
        const user = await getCachedAuthUser()
        const currentUid = user?.id ?? null

        if (!currentUid) {
          setError("Your session could not be verified. Please sign in again.")
          setLoading(false)
          setRefreshing(false)
          return
        }

        const [
          profileRes,
          tasksRes,
          apptsRes,
          leadsRes,
          studentsRes,
          appsRes,
          docsRes,
          paymentsRes,
          auditRes,
          timelineRes,
        ] = await Promise.all([
          supabase
            .from("profiles")
            .select("id, role")
            .or(`auth_user_id.eq.${currentUid},id.eq.${currentUid}`)
            .maybeSingle(),
          supabase
            .from("tasks")
            .select(
              "id, title, due_date, status, category, assigned_to, student_id, lead_id, students(first_name, last_name), leads(full_name)"
            )
            .neq("status", "completed")
            .neq("status", "cancelled")
            .lte("due_date", `${todayKey}T23:59:59+05:30`)
            .order("due_date", { ascending: true })
            .limit(50),
          supabase
            .from("appointments")
            .select(
              "id, scheduled_at, status, appointment_type, mode, counsellor_id, student_id, lead_id, students(first_name, last_name), leads(full_name), profiles(full_name)"
            )
            .gte("scheduled_at", `${todayKey}T00:00:00+05:30`)
            .order("scheduled_at", { ascending: true })
            .limit(30),
          supabase
            .from("leads")
            .select(
              "id, full_name, destination, course, phone, status, assigned_counsellor, created_at, profiles(full_name)"
            )
            .order("created_at", { ascending: false })
            .limit(250),
          supabase
            .from("students")
            .select("id, status, assigned_counsellor, created_at")
            .limit(500),
          supabase
            .from("applications")
            .select(
              "id, application_ref, course_name, status, assigned_counsellor, students(first_name, last_name), universities(name)"
            )
            .limit(500),
          supabase
            .from("documents")
            .select(
              "id, file_name, category, status, student_id, created_at, students(first_name, last_name, assigned_counsellor)"
            )
            .eq("pending_local_delete", false)
            .in("status", ["requested", "under_review", "rejected"])
            .order("created_at", { ascending: false })
            .limit(30),
          supabase
            .from("payments")
            .select(
              "id, invoice_ref, service_description, total_amount, paid_amount, due_date, payment_date, status, created_at, student_id, students(first_name, last_name, assigned_counsellor)"
            )
            .order("created_at", { ascending: false })
            .limit(300),
          supabase
            .from("audit_logs")
            .select("id, action, entity_type, entity_id, actor_name, details, created_at")
            .order("created_at", { ascending: false })
            .limit(10),
          supabase
            .from("lead_timeline")
            .select("id, lead_id, stage, title, description, actor_name, created_at")
            .order("created_at", { ascending: false })
            .limit(10),
        ])

        const firstCoreError =
          tasksRes.error ||
          apptsRes.error ||
          leadsRes.error ||
          studentsRes.error ||
          appsRes.error ||
          docsRes.error

        if (firstCoreError) {
          throw new Error(firstCoreError.message)
        }

        const resolvedUid = profileRes.data?.id || currentUid
        const ownerRole = ["super_admin", "admin"].includes(profileRes.data?.role || "")

        const payload: TodayCachePayload = {
          userId: resolvedUid,
          isOwner: ownerRole,
          tasks: (tasksRes.data as unknown as TaskRow[]) || [],
          appointments: (apptsRes.data as unknown as AppointmentRow[]) || [],
          leads: (leadsRes.data as unknown as LeadRow[]) || [],
          students: (studentsRes.data as unknown as StudentRow[]) || [],
          applications: (appsRes.data as unknown as ApplicationRow[]) || [],
          docs: (docsRes.data as unknown as DocRow[]) || [],
          payments: paymentsRes.error
            ? []
            : (paymentsRes.data as unknown as PaymentRow[]) || [],
          auditLogs: auditRes.error
            ? []
            : (auditRes.data as unknown as AuditLogRow[]) || [],
          timelineEvents: timelineRes.error
            ? []
            : (timelineRes.data as unknown as TimelineRow[]) || [],
        }

        setCachedQuery(cacheKey, payload, currentUid)
        applyPayload(payload)
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not load workspace."
        setError(toFriendlyErrorMessage(msg, "Could not load workspace data."))
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [applyPayload, cacheKey, todayKey]
  )

  React.useEffect(() => {
    void loadTodayData()
  }, [loadTodayData])

  const matchesMine = React.useCallback(
    (ownerCol: string | null | undefined) => {
      if (scope === "all" && isOwner) return true
      if (!userId) return true
      return ownerCol === userId
    },
    [isOwner, scope, userId]
  )

  const filteredTasks = React.useMemo(
    () => tasks.filter((t) => matchesMine(t.assigned_to)),
    [matchesMine, tasks]
  )

  const filteredAppointments = React.useMemo(
    () => appointments.filter((a) => matchesMine(a.counsellor_id)),
    [appointments, matchesMine]
  )

  const filteredLeads = React.useMemo(
    () => leads.filter((l) => matchesMine(l.assigned_counsellor)),
    [leads, matchesMine]
  )

  const filteredStudents = React.useMemo(
    () => students.filter((s) => matchesMine(s.assigned_counsellor)),
    [matchesMine, students]
  )

  const filteredApps = React.useMemo(
    () => applications.filter((a) => matchesMine(a.assigned_counsellor)),
    [applications, matchesMine]
  )

  const filteredDocs = React.useMemo(
    () => docs.filter((d) => matchesMine(d.students?.assigned_counsellor)),
    [docs, matchesMine]
  )

  const filteredPayments = React.useMemo(
    () => payments.filter((p) => matchesMine(p.students?.assigned_counsellor)),
    [matchesMine, payments]
  )

  // Mutations
  const handleCompleteTask = React.useCallback(
    async (taskId: string) => {
      setBusyActionId(taskId)
      try {
        const supabase = createClient()
        const { error: err } = await supabase
          .from("tasks")
          .update({ status: "completed" })
          .eq("id", taskId)
        if (err) throw new Error(err.message)
        invalidateCachePrefix("today:")
        invalidateCachePrefix("tasks:")
        setTasks((prev) => prev.filter((t) => t.id !== taskId))
        pwToast.success("Follow-up completed.")
      } catch (e) {
        pwToast.error(
          toFriendlyErrorMessage(
            e instanceof Error ? e.message : "",
            "Could not update follow-up."
          )
        )
      } finally {
        setBusyActionId(null)
      }
    },
    []
  )

  const handleCompleteAppointment = React.useCallback(async (id: string) => {
    setBusyActionId(id)
    try {
      const supabase = createClient()
      const { error: err } = await supabase
        .from("appointments")
        .update({ status: "completed" })
        .eq("id", id)
      if (err) throw new Error(err.message)
      invalidateCachePrefix("today:")
      invalidateCachePrefix("appointments:")
      setAppointments((prev) =>
        prev.map((a) => (a.id === id ? { ...a, status: "completed" } : a))
      )
      pwToast.success("Session marked completed.")
    } catch (e) {
      pwToast.error(
        toFriendlyErrorMessage(
          e instanceof Error ? e.message : "",
          "Could not update session."
        )
      )
    } finally {
      setBusyActionId(null)
    }
  }, [])

  const handleMarkLeadContacted = React.useCallback(async (leadId: string) => {
    setBusyActionId(leadId)
    try {
      const supabase = createClient()
      const { error: err } = await supabase
        .from("leads")
        .update({
          status: LEAD_STATUS_UI_TO_DB.Contacted,
          last_contacted_at: new Date().toISOString(),
        })
        .eq("id", leadId)
      if (err) throw new Error(err.message)
      invalidateCachePrefix("today:")
      invalidateCachePrefix("leads:")
      setLeads((prev) =>
        prev.map((l) =>
          l.id === leadId ? { ...l, status: LEAD_STATUS_UI_TO_DB.Contacted } : l
        )
      )
      pwToast.success("Enquiry marked as Contacted.")
    } catch (e) {
      pwToast.error(
        toFriendlyErrorMessage(
          e instanceof Error ? e.message : "",
          "Could not update enquiry."
        )
      )
    } finally {
      setBusyActionId(null)
    }
  }, [])

  const handleApproveDoc = React.useCallback(async (docId: string) => {
    setBusyActionId(docId)
    try {
      const supabase = createClient()
      const { error: err } = await supabase
        .from("documents")
        .update({ status: "approved", is_verified: true })
        .eq("id", docId)
      if (err) throw new Error(err.message)
      invalidateCachePrefix("today:")
      invalidateCachePrefix("documents:")
      setDocs((prev) => prev.filter((d) => d.id !== docId))
      pwToast.success("Document marked approved.")
    } catch (e) {
      pwToast.error(
        toFriendlyErrorMessage(
          e instanceof Error ? e.message : "",
          "Could not approve document."
        )
      )
    } finally {
      setBusyActionId(null)
    }
  }, [])

  const handleCreateLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!leadForm.full_name.trim() || !leadForm.phone.trim()) {
      pwToast.error("Full name and phone number are required.")
      return
    }
    setCreatingLead(true)
    try {
      const supabase = createClient()
      const { error: err } = await supabase.from("leads").insert({
        full_name: leadForm.full_name.trim(),
        phone: leadForm.phone.trim(),
        email: leadForm.email.trim() || null,
        destination: leadForm.destination.trim() || null,
        course: leadForm.course.trim() || null,
        notes: leadForm.notes.trim() || null,
        status: LEAD_STATUS_UI_TO_DB.New,
        lead_source: "Staff Entry",
        assigned_counsellor: userId || null,
      })
      if (err) throw new Error(err.message)
      invalidateCachePrefix("today:")
      invalidateCachePrefix("leads:")
      pwToast.success("New enquiry created.")
      setLeadModalOpen(false)
      setLeadForm({
        full_name: "",
        phone: "",
        email: "",
        destination: "United Kingdom",
        course: "",
        notes: "",
      })
      await loadTodayData({ forceRefresh: true })
    } catch (e) {
      pwToast.error(
        toFriendlyErrorMessage(
          e instanceof Error ? e.message : "",
          "Could not create enquiry."
        )
      )
    } finally {
      setCreatingLead(false)
    }
  }

  // Computed metrics (strictly from real Supabase records)
  const newLeads = React.useMemo(
    () => filteredLeads.filter((l) => normalizeLeadStatus(l.status) === "New"),
    [filteredLeads]
  )
  const newLeadsThisMonth = React.useMemo(
    () => filteredLeads.filter((l) => toIstMonthKey(l.created_at) === currentMonthKey).length,
    [currentMonthKey, filteredLeads]
  )

  const activeStudents = React.useMemo(
    () =>
      filteredStudents.filter(
        (s) => !["alumni", "inactive"].includes((s.status || "").toLowerCase())
      ),
    [filteredStudents]
  )
  const studentsThisMonth = React.useMemo(
    () =>
      filteredStudents.filter((s) => toIstMonthKey(s.created_at) === currentMonthKey)
        .length,
    [currentMonthKey, filteredStudents]
  )

  const openApps = React.useMemo(
    () =>
      filteredApps.filter(
        (a) =>
          !["visa_approved_enrolled", "rejected", "withdrawn"].includes(
            (a.status || "").toLowerCase()
          )
      ),
    [filteredApps]
  )
  const offersCount = React.useMemo(
    () =>
      filteredApps.filter((a) =>
        ["conditional_offer_received", "unconditional_offer_received"].includes(
          a.status
        )
      ).length,
    [filteredApps]
  )

  const paymentSummary = React.useMemo(() => {
    let received = 0
    let outstanding = 0
    let overdue = 0
    let openCount = 0
    let overdueCount = 0

    for (const p of filteredPayments) {
      const total = Number(p.total_amount || 0)
      const paid = Number(p.paid_amount || 0)
      const rem = Math.max(0, total - paid)
      received += paid
      if ((p.status || "").toLowerCase() !== "paid" && rem > 0) {
        outstanding += rem
        openCount += 1
        if ((p.status || "").toLowerCase() === "overdue") {
          overdue += rem
          overdueCount += 1
        }
      }
    }
    return { received, outstanding, overdue, openCount, overdueCount }
  }, [filteredPayments])

  // Priority Follow-ups list
  const unifiedFollowUps = React.useMemo<UnifiedFollowUpItem[]>(() => {
    const items: UnifiedFollowUpItem[] = []

    for (const task of filteredTasks) {
      const dueKey = toIstDateKey(task.due_date)
      const isOverdue = Boolean(dueKey && dueKey < todayKey)
      items.push({
        id: `task-${task.id}`,
        kind: "tasks",
        title: task.title,
        subtitle: (task.category || "follow_up").replace(/_/g, " "),
        personName: personDisplayName(task.students, task.leads, "General task"),
        dueLabel: `${formatIstShortDate(task.due_date)} · ${formatIstTime(task.due_date)}`,
        statusLabel: isOverdue ? "Overdue" : "Pending",
        href: "/tasks",
        actionLabel: "Mark Done",
        priorityScore: isOverdue ? 1 : 2,
        onAction: () => handleCompleteTask(task.id),
      })
    }

    for (const appt of filteredAppointments) {
      if (toIstDateKey(appt.scheduled_at) !== todayKey || appt.status !== "scheduled") {
        continue
      }
      items.push({
        id: `appt-${appt.id}`,
        kind: "sessions",
        title: appt.appointment_type || "Counselling Session",
        subtitle: appt.mode || "Office In-Person",
        personName: personDisplayName(appt.students, appt.leads),
        dueLabel: `Today · ${formatIstTime(appt.scheduled_at)}`,
        statusLabel: "Scheduled",
        href: "/appointments",
        actionLabel: "Complete",
        priorityScore: 2,
        onAction: () => handleCompleteAppointment(appt.id),
      })
    }

    for (const lead of newLeads.slice(0, 8)) {
      items.push({
        id: `lead-${lead.id}`,
        kind: "uncontacted",
        title: lead.course || lead.destination || "New Website / CRM Enquiry",
        subtitle: "Uncontacted enquiry",
        personName: lead.full_name,
        dueLabel: formatRelativeTime(lead.created_at),
        statusLabel: "New",
        href: `/leads?search=${encodeURIComponent(lead.full_name)}`,
        actionLabel: "Mark Contacted",
        priorityScore: 3,
        onAction: () => handleMarkLeadContacted(lead.id),
      })
    }

    for (const doc of filteredDocs.slice(0, 6)) {
      items.push({
        id: `doc-${doc.id}`,
        kind: "documents",
        title: doc.file_name,
        subtitle: doc.category.replace(/_/g, " "),
        personName: personDisplayName(doc.students, null, "Student"),
        dueLabel: formatRelativeTime(doc.created_at),
        statusLabel:
          doc.status === "rejected"
            ? "Rejected"
            : doc.status === "requested"
            ? "Requested"
            : "Documents Pending",
        href: `/students/${doc.student_id}`,
        actionLabel: doc.status === "under_review" ? "Approve" : undefined,
        priorityScore: doc.status === "rejected" ? 2 : 4,
        onAction:
          doc.status === "under_review" ? () => handleApproveDoc(doc.id) : undefined,
      })
    }

    return items.sort((a, b) => a.priorityScore - b.priorityScore)
  }, [
    filteredAppointments,
    filteredDocs,
    filteredTasks,
    handleApproveDoc,
    handleCompleteAppointment,
    handleCompleteTask,
    handleMarkLeadContacted,
    newLeads,
    todayKey,
  ])

  const visibleFollowUps = React.useMemo(() => {
    if (followUpFilter === "all") return unifiedFollowUps
    return unifiedFollowUps.filter((item) => item.kind === followUpFilter)
  }, [followUpFilter, unifiedFollowUps])

  // Enquiry pipeline stages
  const pipelineStages = React.useMemo(() => {
    const total = Math.max(filteredLeads.length, 1)
    const counts = {
      New: 0,
      Contacted: 0,
      Interested: 0,
      Converted: 0,
    }
    for (const lead of filteredLeads) {
      const st = normalizeLeadStatus(lead.status)
      if (st === "New") counts.New += 1
      else if (st === "Contacted" || st === "Counselling Scheduled" || st === "Counselling Completed")
        counts.Contacted += 1
      else if (st === "Interested" || st === "Application Started") counts.Interested += 1
      else if (st === "Converted to Student") counts.Converted += 1
    }

    return [
      {
        label: "New",
        count: counts.New,
        pct: filteredLeads.length ? Math.round((counts.New / total) * 100) : 0,
        href: "/leads?tab=uncontacted",
        accent: "bg-[#F28A35]",
      },
      {
        label: "Contacted",
        count: counts.Contacted,
        pct: filteredLeads.length ? Math.round((counts.Contacted / total) * 100) : 0,
        href: "/leads?status=Contacted",
        accent: "bg-[#F2B05E]",
      },
      {
        label: "Interested",
        count: counts.Interested,
        pct: filteredLeads.length ? Math.round((counts.Interested / total) * 100) : 0,
        href: "/leads?status=Interested",
        accent: "bg-[#A6754B]",
      },
      {
        label: "Converted",
        count: counts.Converted,
        pct: filteredLeads.length ? Math.round((counts.Converted / total) * 100) : 0,
        href: "/leads?status=Converted%20to%20Student",
        accent: "bg-[#58B987]",
      },
    ]
  }, [filteredLeads])

  const upcomingSessions = React.useMemo(
    () =>
      filteredAppointments
        .filter((a) => a.status === "scheduled")
        .slice(0, 5),
    [filteredAppointments]
  )

  const appOverviewStages = React.useMemo(() => {
    const prepCount = filteredApps.filter((a) =>
      ["university_shortlisted", "documents_pending", "ready_to_apply"].includes(a.status)
    ).length
    const reviewCount = filteredApps.filter((a) =>
      ["application_submitted", "under_university_review"].includes(a.status)
    ).length
    const offerCount = filteredApps.filter((a) =>
      ["conditional_offer_received", "unconditional_offer_received"].includes(a.status)
    ).length
    const visaCount = filteredApps.filter((a) =>
      [
        "deposit_pending",
        "fee_deposit_paid",
        "cas_i20_issued",
        "visa_applied",
        "visa_approved_enrolled",
      ].includes(a.status)
    ).length

    const denom = Math.max(filteredApps.length, 1)
    return [
      {
        label: "Preparation & Docs",
        count: prepCount,
        pct: filteredApps.length ? Math.round((prepCount / denom) * 100) : 0,
        barColor: "bg-[#A6754B]",
      },
      {
        label: "Submitted & Review",
        count: reviewCount,
        pct: filteredApps.length ? Math.round((reviewCount / denom) * 100) : 0,
        barColor: "bg-[#F2B05E]",
      },
      {
        label: "Offers Received",
        count: offerCount,
        pct: filteredApps.length ? Math.round((offerCount / denom) * 100) : 0,
        barColor: "bg-[#F28A35]",
      },
      {
        label: "Deposit & Visa",
        count: visaCount,
        pct: filteredApps.length ? Math.round((visaCount / denom) * 100) : 0,
        barColor: "bg-[#58B987]",
      },
    ]
  }, [filteredApps])

  const recentActivity = React.useMemo(() => {
    const merged: {
      id: string
      title: string
      description: string
      actor: string
      badge: string
      createdAt: string
      href: string
    }[] = []

    for (const log of auditLogs) {
      const entityLabel = log.entity_type.replace(/_/g, " ")
      merged.push({
        id: `audit-${log.id}`,
        title: `${log.action} · ${entityLabel}`,
        description:
          typeof log.details?.summary === "string"
            ? log.details.summary
            : typeof log.details?.name === "string"
            ? log.details.name
            : `Record ${log.entity_id.slice(0, 8)}`,
        actor: log.actor_name,
        badge: "Audit",
        createdAt: log.created_at,
        href: isOwner ? "/audit-logs" : "/leads",
      })
    }

    for (const ev of timelineEvents) {
      merged.push({
        id: `tl-${ev.id}`,
        title: ev.title,
        description: ev.description || ev.stage,
        actor: ev.actor_name,
        badge: "Enquiry",
        createdAt: ev.created_at,
        href: "/leads",
      })
    }

    return merged
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 8)
  }, [auditLogs, isOwner, timelineEvents])

  const firstName = (profile?.name || "Team").trim().split(/\s+/)[0] || "Team"
  const todayFormatted = React.useMemo(() => formatHeaderDate(new Date()), [])

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto pb-8">
      {/* 03. Dashboard Header & Scope Control */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pt-1">
        <div className="space-y-1 min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#A6754B]">
            {todayFormatted}
          </p>
          <h1 className="text-[26px] md:text-[32px] font-semibold tracking-[-0.025em] text-[#F5EEE7] leading-tight">
            {getIstGreeting()}, {firstName}
          </h1>
          <p className="text-[14px] text-[#B9A99D]">
            Here&apos;s what&apos;s happening at Pathway today.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isOwner ? (
            <div
              role="group"
              aria-label="Dashboard scope"
              className="inline-flex items-center rounded-[12px] bg-[#21130E] border border-[rgba(245,238,231,0.12)] p-1"
            >
              <button
                type="button"
                onClick={() => setScope("mine")}
                className={cn(
                  "px-3.5 py-1.5 rounded-[8px] text-[12.5px] font-semibold transition-all cursor-pointer",
                  scope === "mine"
                    ? "bg-[#F28A35] text-[#140D0A] shadow-sm"
                    : "text-[#B9A99D] hover:text-[#F5EEE7]"
                )}
              >
                My Work
              </button>
              <button
                type="button"
                onClick={() => setScope("all")}
                className={cn(
                  "px-3.5 py-1.5 rounded-[8px] text-[12.5px] font-semibold transition-all cursor-pointer",
                  scope === "all"
                    ? "bg-[#F28A35] text-[#140D0A] shadow-sm"
                    : "text-[#B9A99D] hover:text-[#F5EEE7]"
                )}
              >
                All Team
              </button>
            </div>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[10px] bg-[#21130E] border border-[rgba(245,238,231,0.12)] text-[12px] font-semibold text-[#B9A99D]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#F28A35]" aria-hidden="true" />
              My Work
            </span>
          )}

          <PwButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void loadTodayData({ forceRefresh: true })}
            disabled={refreshing || loading}
            className="h-9 rounded-[10px]"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", refreshing && "animate-spin")}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </PwButton>

          <PwButton
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setLeadModalOpen(true)}
            className="h-9 rounded-[10px]"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Enquiry</span>
          </PwButton>
        </div>
      </header>

      {error && (
        <PwErrorState
          title="Could not load dashboard metrics"
          message={error}
          onRetry={() => void loadTodayData({ forceRefresh: true })}
        />
      )}

      {/* 04. Four KPI Cards (Equal Balanced Weight) */}
      <section aria-label="Key metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {loading ? (
          <>
            <PwStatCardSkeleton />
            <PwStatCardSkeleton />
            <PwStatCardSkeleton />
            <PwStatCardSkeleton />
          </>
        ) : (
          <>
            <Link
              href="/leads?tab=uncontacted"
              className="group block rounded-[16px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A35]"
            >
              <PwStatCard
                title="New Enquiries"
                value={newLeads.length}
                subtitle={`${filteredLeads.length} total enquiries · ${newLeadsThisMonth} this month`}
                delta={newLeads.length > 0 ? "Needs review" : undefined}
                deltaPositive={newLeads.length === 0}
                icon={Sparkles}
                className="h-full"
              />
            </Link>

            <Link
              href="/students"
              className="group block rounded-[16px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A35]"
            >
              <PwStatCard
                title="Active Students"
                value={activeStudents.length}
                subtitle={`${studentsThisMonth} enrolled this month`}
                icon={GraduationCap}
                className="h-full"
              />
            </Link>

            <Link
              href="/applications"
              className="group block rounded-[16px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A35]"
            >
              <PwStatCard
                title="Open Applications"
                value={openApps.length}
                subtitle={`${offersCount} offer${offersCount === 1 ? "" : "s"} received`}
                icon={FolderKanban}
                className="h-full"
              />
            </Link>

            <Link
              href="/payments"
              className="group block rounded-[16px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A35]"
            >
              <PwStatCard
                title="Payments Due"
                value={isOwner ? formatInr(paymentSummary.outstanding) : "Restricted"}
                subtitle={
                  isOwner
                    ? `${paymentSummary.overdueCount} overdue · ${paymentSummary.openCount} open invoices`
                    : "Owner access required"
                }
                delta={
                  isOwner && paymentSummary.overdue > 0
                    ? `${formatInr(paymentSummary.overdue)} overdue`
                    : undefined
                }
                deltaPositive={false}
                icon={IndianRupee}
                className="h-full"
              />
            </Link>
          </>
        )}
      </section>

      {/* 05. Today's Follow-ups (Full-Width Priority Action Panel) */}
      <LiquidCard variant="glass" className="p-5 md:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5">
          <div className="flex items-start gap-3">
            <span className="h-9 w-9 rounded-[10px] bg-[rgba(242,138,53,0.14)] border border-[rgba(242,138,53,0.28)] flex items-center justify-center shrink-0 text-[#F28A35]">
              <ClipboardCheck className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-[#F5EEE7]">
                  Today&apos;s Follow-ups
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[11.5px] font-semibold tabular-nums bg-[rgba(242,138,53,0.14)] text-[#F28A35] border border-[rgba(242,138,53,0.28)]">
                  {unifiedFollowUps.length}
                </span>
              </div>
              <p className="text-[13px] text-[#B9A99D] mt-0.5">
                Overdue tasks, today&apos;s sessions, uncontacted leads, and document reviews.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: "All" },
                { id: "tasks", label: "Tasks" },
                { id: "sessions", label: "Sessions" },
                { id: "uncontacted", label: "Uncontacted" },
                { id: "documents", label: "Documents" },
              ] as { id: FollowUpFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFollowUpFilter(tab.id)}
                className={cn(
                  "px-3 py-1.5 rounded-full text-[12px] font-semibold transition-colors cursor-pointer border",
                  followUpFilter === tab.id
                    ? "bg-[#F28A35] text-[#140D0A] border-[#F28A35]"
                    : "bg-[rgba(245,238,231,0.04)] text-[#B9A99D] border-[rgba(245,238,231,0.1)] hover:text-[#F5EEE7] hover:bg-[rgba(245,238,231,0.08)]"
                )}
              >
                {tab.label}
              </button>
            ))}

            <Link
              href="/tasks"
              className="ml-1 inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#F28A35] hover:underline whitespace-nowrap"
            >
              <span>All tasks</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            <PwSkeleton className="h-12 w-full rounded-[12px]" />
            <PwSkeleton className="h-12 w-full rounded-[12px]" />
            <PwSkeleton className="h-12 w-full rounded-[12px]" />
          </div>
        ) : visibleFollowUps.length === 0 ? (
          <PwEmptyState
            icon={CheckCircle2}
            title="You're all caught up."
            description="No follow-ups require your attention right now."
            actionLabel="Schedule Session"
            onAction={() => setAppointmentModalOpen(true)}
            className="py-7"
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[rgba(245,238,231,0.08)] text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#B9A99D]">
                    <th className="py-2.5 pr-4">Item</th>
                    <th className="py-2.5 px-3">Student / Lead</th>
                    <th className="py-2.5 px-3">Due / Age</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 pl-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(245,238,231,0.06)]">
                  {visibleFollowUps.slice(0, 10).map((item) => {
                    const isBusy =
                      busyActionId === item.id.replace(/^(task|appt|lead|doc)-/, "")
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-[rgba(245,238,231,0.03)] transition-colors"
                      >
                        <td className="py-3 pr-4">
                          <Link
                            href={item.href}
                            className="text-[13.5px] font-semibold text-[#F5EEE7] hover:text-[#F28A35] transition-colors block truncate max-w-[340px]"
                          >
                            {item.title}
                          </Link>
                          <p className="text-[12px] text-[#B9A99D] capitalize mt-0.5">
                            {item.subtitle}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-[13px] font-medium text-[#F5EEE7] whitespace-nowrap">
                          {item.personName}
                        </td>
                        <td className="py-3 px-3 text-[12.5px] text-[#B9A99D] tabular-nums whitespace-nowrap">
                          {item.dueLabel}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <PwStatusBadge status={item.statusLabel} />
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            {item.onAction && item.actionLabel && (
                              <PwButton
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => void item.onAction?.()}
                                disabled={isBusy}
                                className="h-7 px-2.5 rounded-[8px] text-[12px]"
                              >
                                {isBusy ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  <Check className="h-3 w-3 text-[#58B987]" />
                                )}
                                <span>{item.actionLabel}</span>
                              </PwButton>
                            )}
                            <Link
                              href={item.href}
                              className="inline-flex items-center justify-center h-7 px-2.5 rounded-[8px] text-[12px] font-medium text-[#B9A99D] hover:text-[#F5EEE7] hover:bg-[rgba(245,238,231,0.06)] transition-colors"
                            >
                              Open
                            </Link>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile stacked rows */}
            <div className="md:hidden space-y-2.5">
              {visibleFollowUps.slice(0, 8).map((item) => {
                const isBusy =
                  busyActionId === item.id.replace(/^(task|appt|lead|doc)-/, "")
                return (
                  <div
                    key={item.id}
                    className="rounded-[12px] bg-[rgba(20,13,10,0.45)] border border-[rgba(245,238,231,0.08)] p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={item.href}
                          className="text-[13.5px] font-semibold text-[#F5EEE7] hover:text-[#F28A35] block truncate"
                        >
                          {item.title}
                        </Link>
                        <p className="text-[12px] text-[#B9A99D] mt-0.5">
                          {item.personName} · {item.dueLabel}
                        </p>
                      </div>
                      <PwStatusBadge status={item.statusLabel} />
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11.5px] text-[#B9A99D] capitalize">
                        {item.subtitle}
                      </span>
                      <div className="flex items-center gap-2">
                        {item.onAction && item.actionLabel && (
                          <PwButton
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => void item.onAction?.()}
                            disabled={isBusy}
                            className="h-7 px-2.5 rounded-[8px] text-[12px]"
                          >
                            {item.actionLabel}
                          </PwButton>
                        )}
                        <Link
                          href={item.href}
                          className="text-[12px] font-semibold text-[#F28A35]"
                        >
                          Open →
                        </Link>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </LiquidCard>

      {/* 06. Enquiry Pipeline & Upcoming Sessions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Enquiry Pipeline */}
        <LiquidCard variant="glass" className="lg:col-span-7 p-5 md:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-[10px] bg-[rgba(242,138,53,0.14)] border border-[rgba(242,138,53,0.26)] flex items-center justify-center text-[#F28A35]">
                <Users className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#F5EEE7]">
                  Enquiry Pipeline
                </h2>
                <p className="text-[12.5px] text-[#B9A99D]">
                  {filteredLeads.length} total enquiries in CRM
                </p>
              </div>
            </div>
            <Link
              href="/leads"
              className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#F28A35] hover:underline shrink-0"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <PwSkeleton className="h-24 rounded-[12px]" />
              <PwSkeleton className="h-24 rounded-[12px]" />
              <PwSkeleton className="h-24 rounded-[12px]" />
              <PwSkeleton className="h-24 rounded-[12px]" />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {pipelineStages.map((stage) => (
                  <Link
                    key={stage.label}
                    href={stage.href}
                    className="group rounded-[12px] bg-[rgba(20,13,10,0.5)] border border-[rgba(245,238,231,0.09)] hover:border-[rgba(242,138,53,0.4)] p-3.5 transition-all"
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#B9A99D]">
                      {stage.label}
                    </p>
                    <div className="mt-1.5 flex items-baseline justify-between gap-2">
                      <span className="text-[24px] font-bold tabular-nums text-[#F5EEE7] leading-none">
                        {stage.count}
                      </span>
                      <span className="text-[11.5px] font-medium tabular-nums text-[#B9A99D]">
                        {stage.pct}%
                      </span>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full rounded-full bg-[rgba(245,238,231,0.08)] overflow-hidden">
                      <div
                        className={cn("h-full rounded-full transition-all", stage.accent)}
                        style={{ width: `${Math.max(stage.pct, stage.count > 0 ? 8 : 0)}%` }}
                      />
                    </div>
                  </Link>
                ))}
              </div>

              {/* Recent Enquiries mini-list */}
              <div className="mt-5 pt-4 border-t border-[rgba(245,238,231,0.08)]">
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#B9A99D]">
                    Recent Enquiries
                  </h3>
                  <button
                    type="button"
                    onClick={() => setLeadModalOpen(true)}
                    className="text-[12px] font-semibold text-[#F28A35] hover:underline cursor-pointer"
                  >
                    + Add Enquiry
                  </button>
                </div>

                {filteredLeads.length === 0 ? (
                  <p className="text-[13px] text-[#B9A99D] py-3">
                    No enquiries recorded yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[rgba(245,238,231,0.06)]">
                    {filteredLeads.slice(0, 4).map((lead) => (
                      <Link
                        key={lead.id}
                        href={`/leads?search=${encodeURIComponent(lead.full_name)}`}
                        className="flex items-center justify-between gap-3 py-2.5 hover:bg-[rgba(245,238,231,0.03)] px-2 -mx-2 rounded-[8px] transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-[13.5px] font-medium text-[#F5EEE7] truncate">
                            {lead.full_name}
                          </p>
                          <p className="text-[12px] text-[#B9A99D] truncate">
                            {[lead.destination, lead.course].filter(Boolean).join(" · ") ||
                              "General consultation"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="hidden sm:inline text-[11.5px] text-[#B9A99D] tabular-nums">
                            {formatRelativeTime(lead.created_at)}
                          </span>
                          <PwStatusBadge status={normalizeLeadStatus(lead.status)} />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </LiquidCard>

        {/* Right: Upcoming Sessions */}
        <LiquidCard variant="glass" className="lg:col-span-5 p-5 md:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-[10px] bg-[rgba(166,117,75,0.16)] border border-[rgba(166,117,75,0.28)] flex items-center justify-center text-[#F2B05E]">
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#F5EEE7]">
                  Upcoming Sessions
                </h2>
                <p className="text-[12.5px] text-[#B9A99D]">
                  {upcomingSessions.length} scheduled ahead
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <PwButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setAppointmentModalOpen(true)}
                className="h-8 px-2.5 rounded-[8px] text-[12px]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Book</span>
              </PwButton>
              <Link
                href="/appointments"
                className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#F28A35] hover:underline"
              >
                <span>Calendar</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {loading ? (
            <div className="space-y-3">
              <PwSkeleton className="h-14 w-full rounded-[12px]" />
              <PwSkeleton className="h-14 w-full rounded-[12px]" />
              <PwSkeleton className="h-14 w-full rounded-[12px]" />
            </div>
          ) : upcomingSessions.length === 0 ? (
            <PwEmptyState
              icon={CalendarClock}
              title="No upcoming sessions"
              description="Schedule a student or enquiry counselling session."
              actionLabel="Book Session"
              onAction={() => setAppointmentModalOpen(true)}
              className="py-8"
            />
          ) : (
            <div className="space-y-2.5">
              {upcomingSessions.map((appt) => {
                const isToday = toIstDateKey(appt.scheduled_at) === todayKey
                const isBusy = busyActionId === appt.id
                return (
                  <div
                    key={appt.id}
                    className="flex items-center justify-between gap-3 rounded-[12px] bg-[rgba(20,13,10,0.48)] border border-[rgba(245,238,231,0.08)] p-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "text-[11px] font-semibold px-2 py-0.5 rounded-[6px] tabular-nums",
                            isToday
                              ? "bg-[rgba(242,138,53,0.16)] text-[#F28A35]"
                              : "bg-[rgba(245,238,231,0.08)] text-[#B9A99D]"
                          )}
                        >
                          {isToday ? "Today" : formatIstShortDate(appt.scheduled_at)} ·{" "}
                          {formatIstTime(appt.scheduled_at)}
                        </span>
                        <span className="text-[11.5px] text-[#B9A99D] truncate">
                          {appt.mode || "Office"}
                        </span>
                      </div>
                      <p className="text-[13.5px] font-semibold text-[#F5EEE7] truncate mt-1">
                        {personDisplayName(appt.students, appt.leads)}
                      </p>
                      <p className="text-[12px] text-[#B9A99D] truncate">
                        {appt.appointment_type || "Counselling"}
                        {appt.profiles?.full_name ? ` · ${appt.profiles.full_name}` : ""}
                      </p>
                    </div>

                    <PwButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={isBusy}
                      onClick={() => void handleCompleteAppointment(appt.id)}
                      className="h-7 px-2.5 rounded-[8px] text-[12px] shrink-0"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Check className="h-3 w-3 text-[#58B987]" />
                      )}
                      <span>Done</span>
                    </PwButton>
                  </div>
                )
              })}
            </div>
          )}
        </LiquidCard>
      </div>

      {/* 07. Application Overview & Payment Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Application Overview */}
        <LiquidCard variant="glass" className="lg:col-span-6 p-5 md:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-[10px] bg-[rgba(245,238,231,0.06)] border border-[rgba(245,238,231,0.12)] flex items-center justify-center text-[#F28A35]">
                <FileText className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#F5EEE7]">
                  Application Overview
                </h2>
                <p className="text-[12.5px] text-[#B9A99D]">
                  {openApps.length} open across {filteredApps.length} total applications
                </p>
              </div>
            </div>

            <Link
              href="/applications"
              className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#F28A35] hover:underline shrink-0"
            >
              <span>Pipeline</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3">
              <PwSkeleton className="h-10 w-full rounded-[10px]" />
              <PwSkeleton className="h-10 w-full rounded-[10px]" />
              <PwSkeleton className="h-10 w-full rounded-[10px]" />
            </div>
          ) : filteredApps.length === 0 ? (
            <PwEmptyState
              icon={FolderKanban}
              title="No applications yet"
              description="University applications created for students will appear by stage here."
              actionLabel="View Applications"
              onAction={() => router.push("/applications")}
              className="py-7"
            />
          ) : (
            <div className="space-y-3.5">
              {appOverviewStages.map((stage) => (
                <div key={stage.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-medium text-[#F5EEE7]">{stage.label}</span>
                    <span className="tabular-nums font-semibold text-[#B9A99D]">
                      <strong className="text-[#F5EEE7]">{stage.count}</strong> · {stage.pct}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[rgba(245,238,231,0.08)] overflow-hidden">
                    <div
                      className={cn("h-full rounded-full transition-all", stage.barColor)}
                      style={{ width: `${Math.max(stage.pct, stage.count > 0 ? 5 : 0)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </LiquidCard>

        {/* Payment Overview */}
        <LiquidCard variant="glass" className="lg:col-span-6 p-5 md:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-[10px] bg-[rgba(88,185,135,0.12)] border border-[rgba(88,185,135,0.24)] flex items-center justify-center text-[#58B987]">
                <IndianRupee className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#F5EEE7]">
                  Payment Overview
                </h2>
                <p className="text-[12.5px] text-[#B9A99D]">
                  Fee collections and pending student invoices
                </p>
              </div>
            </div>

            {isOwner && (
              <Link
                href="/payments"
                className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#F28A35] hover:underline shrink-0"
              >
                <span>View payments</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            )}
          </div>

          {!isOwner ? (
            <PwEmptyState
              icon={ShieldCheck}
              title="Owner access required"
              description="Financial totals and invoices are visible to administrator accounts only."
              className="py-7"
            />
          ) : loading ? (
            <div className="space-y-3">
              <PwSkeleton className="h-16 w-full rounded-[12px]" />
              <PwSkeleton className="h-12 w-full rounded-[12px]" />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="rounded-[12px] bg-[rgba(20,13,10,0.48)] border border-[rgba(245,238,231,0.08)] p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#B9A99D]">
                    Received
                  </p>
                  <p className="text-[18px] font-bold tabular-nums text-[#58B987] mt-1 truncate">
                    {formatInr(paymentSummary.received)}
                  </p>
                </div>
                <div className="rounded-[12px] bg-[rgba(20,13,10,0.48)] border border-[rgba(245,238,231,0.08)] p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#B9A99D]">
                    Outstanding
                  </p>
                  <p className="text-[18px] font-bold tabular-nums text-[#F28A35] mt-1 truncate">
                    {formatInr(paymentSummary.outstanding)}
                  </p>
                </div>
                <div className="rounded-[12px] bg-[rgba(20,13,10,0.48)] border border-[rgba(245,238,231,0.08)] p-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#B9A99D]">
                    Overdue
                  </p>
                  <p className="text-[18px] font-bold tabular-nums text-[#F07167] mt-1 truncate">
                    {formatInr(paymentSummary.overdue)}
                  </p>
                </div>
              </div>

              {filteredPayments.length === 0 ? (
                <p className="text-[13px] text-[#B9A99D] py-3">
                  No invoices recorded yet.
                </p>
              ) : (
                <div className="divide-y divide-[rgba(245,238,231,0.06)]">
                  {filteredPayments.slice(0, 4).map((p) => {
                    const remaining = Math.max(
                      0,
                      Number(p.total_amount || 0) - Number(p.paid_amount || 0)
                    )
                    return (
                      <Link
                        key={p.id}
                        href="/payments"
                        className="flex items-center justify-between gap-3 py-2.5 hover:bg-[rgba(245,238,231,0.03)] px-2 -mx-2 rounded-[8px] transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[#F5EEE7] truncate">
                            {personDisplayName(p.students, null, p.invoice_ref)}
                          </p>
                          <p className="text-[11.5px] text-[#B9A99D] truncate">
                            {p.invoice_ref} · {p.service_description}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="text-[13px] font-semibold tabular-nums text-[#F5EEE7]">
                            {formatInr(remaining > 0 ? remaining : Number(p.total_amount || 0))}
                          </span>
                          <PwStatusBadge status={formatPaymentBadgeStatus(p.status)} />
                        </div>
                      </Link>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </LiquidCard>
      </div>

      {/* 08. Recent Activity (Real audit_logs & lead_timeline) */}
      <LiquidCard variant="glass" className="p-5 md:p-6">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <span className="h-8 w-8 rounded-[10px] bg-[rgba(245,238,231,0.06)] border border-[rgba(245,238,231,0.12)] flex items-center justify-center text-[#A6754B]">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#F5EEE7]">
                Recent Activity
              </h2>
              <p className="text-[12.5px] text-[#B9A99D]">
                Latest recorded staff actions and enquiry updates
              </p>
            </div>
          </div>

          {isOwner && (
            <Link
              href="/audit-logs"
              className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#F28A35] hover:underline shrink-0"
            >
              <span>Audit logs</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>

        {loading ? (
          <div className="space-y-2.5">
            <PwSkeleton className="h-11 w-full rounded-[10px]" />
            <PwSkeleton className="h-11 w-full rounded-[10px]" />
          </div>
        ) : recentActivity.length === 0 ? (
          <PwEmptyState
            icon={Activity}
            title="No recent activity recorded"
            description="Staff updates, status changes, and audit events will appear chronologically here."
            className="py-6"
          />
        ) : (
          <div className="divide-y divide-[rgba(245,238,231,0.06)]">
            {recentActivity.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2.5 px-2 -mx-2 rounded-[8px] hover:bg-[rgba(245,238,231,0.03)] transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.05em] px-2 py-0.5 rounded-[6px] bg-[rgba(245,238,231,0.07)] text-[#B9A99D]">
                      {item.badge}
                    </span>
                    <span className="text-[13.5px] font-medium text-[#F5EEE7] truncate">
                      {item.title}
                    </span>
                  </div>
                  <p className="text-[12px] text-[#B9A99D] truncate mt-0.5">
                    {item.description}
                  </p>
                </div>

                <div className="flex items-center gap-3 text-[12px] text-[#B9A99D] shrink-0">
                  <span>{item.actor}</span>
                  <span className="tabular-nums text-[#A6754B]">
                    {formatRelativeTime(item.createdAt)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </LiquidCard>

      {/* Modals preserved */}
      <AppointmentFormModal
        open={appointmentModalOpen}
        onOpenChange={setAppointmentModalOpen}
        onCreated={() => {
          invalidateCachePrefix("today:")
          void loadTodayData({ forceRefresh: true })
        }}
      />

      <PwModal
        open={leadModalOpen}
        onOpenChange={setLeadModalOpen}
        title="New Enquiry"
        description="Log a prospective student enquiry into Pathway CRM."
        footer={
          <>
            <PwButton
              type="button"
              variant="secondary"
              onClick={() => setLeadModalOpen(false)}
              disabled={creatingLead}
            >
              Cancel
            </PwButton>
            <PwButton
              type="submit"
              form="today-new-lead-form"
              variant="primary"
              loading={creatingLead}
            >
              Create Enquiry
            </PwButton>
          </>
        }
      >
        <form id="today-new-lead-form" onSubmit={handleCreateLeadSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PwInput
              label="Full name *"
              required
              placeholder="Enter full name"
              value={leadForm.full_name}
              onChange={(e) => setLeadForm((p) => ({ ...p, full_name: e.target.value }))}
            />
            <PwInput
              label="Phone number *"
              required
              placeholder="Enter contact number"
              value={leadForm.phone}
              onChange={(e) => setLeadForm((p) => ({ ...p, phone: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PwInput
              label="Email address"
              type="email"
              placeholder="student@example.com"
              value={leadForm.email}
              onChange={(e) => setLeadForm((p) => ({ ...p, email: e.target.value }))}
            />
            <PwSelect
              label="Preferred destination"
              value={leadForm.destination}
              onChange={(e) => setLeadForm((p) => ({ ...p, destination: e.target.value }))}
            >
              {LEAD_DESTINATIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </PwSelect>
          </div>

          <PwInput
            label="Interested course / intake"
            placeholder="e.g. MSc Data Science · Sep 2026"
            value={leadForm.course}
            onChange={(e) => setLeadForm((p) => ({ ...p, course: e.target.value }))}
          />

          <PwInput
            label="Notes"
            placeholder="Academic background or counselling context"
            value={leadForm.notes}
            onChange={(e) => setLeadForm((p) => ({ ...p, notes: e.target.value }))}
          />
        </form>
      </PwModal>
    </div>
  )
}

export const DashboardClient = DashboardClientView
