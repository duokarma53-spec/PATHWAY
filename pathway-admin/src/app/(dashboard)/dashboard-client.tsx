"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  Calendar,
  CreditCard,
  FileText,
  GraduationCap,
  Inbox,
  Plus,
  Search,
} from "lucide-react"
import { format, subMonths } from "date-fns"
import { createClient } from "@/lib/supabase/client"
import {
  getCachedAuthUser,
  getCachedQuery,
  invalidateCachePrefix,
  setCachedQuery,
} from "@/lib/cache/crm-cache"
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error"
import { useAdminProfile } from "@/lib/profile/use-admin-profile"
import { recalculateStudentDocumentProgress } from "@/lib/local-vault/documents-service"

const TodayEnquiriesChart = dynamic(
  () => import("@/components/liquid/today-enquiries-chart").then((m) => m.TodayEnquiriesChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-[256px] w-full rounded-[20px] bg-[rgba(246,215,176,0.06)] animate-pulse" />
    ),
  }
)

const AppointmentFormModal = dynamic(
  () =>
    import("@/components/forms/appointment-form-modal").then((m) => m.AppointmentFormModal),
  { ssr: false }
)
import {
  PwButton,
  PwDataTable,
  PwErrorState,
  PwInput,
  PwModal,
  PwSelect,
  PwStatusBadge,
  PwTableSkeleton,
  pwToast,
  type PwColumn,
} from "@/components/design-system"
import { LiquidCard } from "@/components/liquid/liquid-card"
import { LiquidCompactEmpty } from "@/components/liquid/liquid-compact-empty"
import { LiquidSlidingTabs } from "@/components/liquid/liquid-sliding-tabs"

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
    color: "bg-[#F6D7B0]",
  },
  {
    key: "review",
    label: "Review & submission",
    statuses: ["application_submitted", "under_university_review"],
    color: "bg-[#F4A261]",
  },
  {
    key: "offer",
    label: "Offers received",
    statuses: ["conditional_offer_received", "unconditional_offer_received"],
    color: "bg-[#E8742C]",
  },
  {
    key: "visa",
    label: "Deposit & visa",
    statuses: ["deposit_pending", "fee_deposit_paid", "cas_i20_issued", "visa_applied"],
    color: "bg-[#C2531C]",
  },
  {
    key: "done",
    label: "Completed / closed",
    statuses: ["visa_approved_enrolled", "rejected", "withdrawn"],
    color: "bg-[#8C3F1D]",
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
      const user = await getCachedAuthUser()
      const currentUid = user?.id || null

      const cached = getCachedQuery<{
        identityIds: string[]
        isOwner: boolean
        tasks: RawTask[]
        appointments: RawAppointment[]
        leads: RawLead[]
        students: RawStudent[]
        applications: RawApplication[]
        documents: RawDocument[]
        payments: RawPayment[]
      }>(`today:overview:${todayKey}`)

      if (cached) {
        setIdentityIds(cached.data.identityIds)
        setIsOwner(cached.data.isOwner)
        if (!cached.data.isOwner) setScope("mine")
        setTasks(cached.data.tasks)
        setAppointments(cached.data.appointments)
        setLeads(cached.data.leads)
        setStudents(cached.data.students)
        setApplications(cached.data.applications)
        setDocuments(cached.data.documents)
        setPayments(cached.data.payments)
        setLoading(false)
        if (!cached.isStale) return
      }

      // Run profile resolution AND all 7 queries in parallel (zero waterfall)
      const [
        profileRes,
        tasksRes,
        apptsRes,
        leadsRes,
        studentsRes,
        appsRes,
        docsRes,
        paymentsRes,
      ] = await Promise.all([
        currentUid
          ? supabase
              .from("profiles")
              .select("id, role")
              .or(`auth_user_id.eq.${currentUid},id.eq.${currentUid}`)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        supabase
          .from("tasks")
          .select(
            "id, title, due_date, status, category, assigned_to, student_id, lead_id, students(first_name, last_name), leads(full_name)"
          )
          .neq("status", "completed")
          .lte("due_date", `${todayKey}T23:59:59+05:30`)
          .order("due_date", { ascending: true })
          .limit(50),
        supabase
          .from("appointments")
          .select(
            "id, scheduled_at, appointment_type, mode, status, notes, counsellor_id, student_id, lead_id, profiles(full_name), students(first_name, last_name), leads(full_name)"
          )
          .neq("status", "cancelled")
          .gte("scheduled_at", `${todayKey}T00:00:00+05:30`)
          .lte("scheduled_at", `${todayKey}T23:59:59+05:30`)
          .order("scheduled_at", { ascending: true })
          .limit(30),
        supabase
          .from("leads")
          .select(
            "id, full_name, destination, course, phone, status, assigned_counsellor, created_at, profiles(full_name)"
          )
          .order("created_at", { ascending: false })
          .limit(200),
        supabase
          .from("students")
          .select("id, status, assigned_counsellor, created_at")
          .limit(500),
        supabase
          .from("applications")
          .select("id, status, assigned_counsellor")
          .limit(500),
        supabase
          .from("documents")
          .select(
            "id, file_name, category, status, student_id, created_at, students(first_name, last_name, assigned_counsellor)"
          )
          .eq("pending_local_delete", false)
          .in("status", ["requested", "under_review", "rejected"])
          .order("created_at", { ascending: false })
          .limit(25),
        supabase
          .from("payments")
          .select(
            "id, total_amount, paid_amount, status, student_id, students(assigned_counsellor)"
          )
          .in("status", ["pending", "partial", "overdue"])
          .limit(200),
      ])

      const ids: string[] = currentUid ? [currentUid] : []
      const profileRow = profileRes?.data
      if (profileRow?.id && !ids.includes(profileRow.id)) {
        ids.push(profileRow.id)
      }
      const roleLower = (profileRow?.role || "").toLowerCase()
      const ownerCheck =
        roleLower === "super admin" || roleLower === "admin" || roleLower === "owner" || !roleLower
      setIsOwner(ownerCheck)
      if (!ownerCheck) setScope("mine")
      setIdentityIds(ids)

      const firstErr =
        tasksRes.error ||
        apptsRes.error ||
        leadsRes.error ||
        studentsRes.error ||
        appsRes.error ||
        docsRes.error ||
        paymentsRes.error

      if (firstErr) {
        setErrorMsg(toFriendlyErrorMessage(firstErr, "Some Today queries could not load."))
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
      const mappedStudents: RawStudent[] = ((studentsRes.data || []) as any[]).map((s) => ({
        id: s.id,
        status: (s.status || "active").toLowerCase(),
        assignedCounsellor: s.assigned_counsellor || null,
        createdAt: s.created_at || "",
      }))
      setStudents(mappedStudents)

      // Applications
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const mappedApps: RawApplication[] = ((appsRes.data || []) as any[]).map((a) => ({
        id: a.id,
        status: (a.status || "university_shortlisted").toLowerCase(),
        assignedCounsellor: a.assigned_counsellor || null,
      }))
      setApplications(mappedApps)

      // Documents
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const mappedDocs: RawDocument[] = ((docsRes.data || []) as any[]).map((d) => {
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
      })
      setDocuments(mappedDocs)

      // Payments
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const mappedPayments: RawPayment[] = ((paymentsRes.data || []) as any[]).map((p) => ({
        id: p.id,
        totalAmount: Number(p.total_amount || 0),
        paidAmount: Number(p.paid_amount || 0),
        status: p.status || "pending",
        counsellorId: p.students?.assigned_counsellor || null,
      }))
      setPayments(mappedPayments)

      if (!firstErr && currentUid) {
        setCachedQuery(
          `today:overview:${todayKey}`,
          {
            identityIds: ids,
            isOwner: ownerCheck,
            tasks: mappedTasks,
            appointments: mappedAppts,
            leads: mappedLeads,
            students: mappedStudents,
            applications: mappedApps,
            documents: mappedDocs,
            payments: mappedPayments,
          },
          currentUid
        )
      }
    } catch (err: unknown) {
      setErrorMsg(toFriendlyErrorMessage(err, "Failed to load Today data."))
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
    invalidateCachePrefix("today:")
    invalidateCachePrefix("tasks:")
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
    invalidateCachePrefix("today:")
    invalidateCachePrefix("appointments:")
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
    invalidateCachePrefix("today:")
    invalidateCachePrefix("documents:")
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
    invalidateCachePrefix("today:")
    invalidateCachePrefix("leads:")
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
      invalidateCachePrefix("today:")
      invalidateCachePrefix("leads:")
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

  const totalStudentsCount = scopedStudents.length
  const activeStudentsPct =
    totalStudentsCount > 0 ? Math.round((activeStudentsCount / totalStudentsCount) * 100) : 0
  const totalAppsCount = scopedApps.length
  const openAppsPct =
    totalAppsCount > 0 ? Math.round((openApplicationsCount / totalAppsCount) * 100) : 0
  const uncontactedLeadShare =
    scopedLeads.length > 0 ? Math.round((newEnquiriesCount / scopedLeads.length) * 100) : 0

  const unpaidBilledSum = React.useMemo(
    () => scopedPayments.reduce((sum, p) => sum + p.totalAmount, 0),
    [scopedPayments]
  )
  const unpaidPaidSum = React.useMemo(
    () => scopedPayments.reduce((sum, p) => sum + p.paidAmount, 0),
    [scopedPayments]
  )
  const unpaidSettlementPct =
    unpaidBilledSum > 0 ? Math.round((unpaidPaidSum / unpaidBilledSum) * 100) : 0

  const followUpOverduePct =
    scopedTasks.length > 0 ? Math.round((overdueTasks.length / scopedTasks.length) * 100) : 0

  const sparklineGeometry = React.useMemo(() => {
    const vals = monthlySeries.map((m) => m.enquiries)
    const maxVal = Math.max(...vals, 1)
    const width = 220
    const height = 42
    const step = vals.length > 1 ? width / (vals.length - 1) : width
    const points = vals.map((v, i) => {
      const x = Math.round(i * step * 10) / 10
      const y = Math.round((height - 6 - (v / maxVal) * (height - 14)) * 10) / 10
      return `${x},${y}`
    })
    return {
      line: points.join(" "),
      area: `0,${height} ${points.join(" ")} ${width},${height}`,
      hasValues: vals.some((v) => v > 0),
    }
  }, [monthlySeries])

  return (
    <div className="max-w-[1440px] mx-auto space-y-6 pb-10 min-w-0">
      {/* Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pt-1">
        <div>
          <p className="text-[12px] font-medium tracking-[0.06em] uppercase text-[#C9B5A6]">
            {todayLabel || "India Standard Time"}
          </p>
          <h1 className="text-[28px] sm:text-[34px] font-semibold tracking-tight text-[#FBF3EA] leading-[1.12] mt-1">
            {greeting}, {profile.name || "Owner"}
          </h1>
          <p className="text-[13.5px] text-[#C9B5A6] mt-1.5">
            Daily enquiries, student follow-ups, applications and payments at a glance.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {isOwner && (
            <LiquidSlidingTabs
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

      {/* TOP BENTO ROW — Varied Visual Weights, No Identical Boxes */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* 1. MOLTEN ORANGE HERO CARD: New Enquiries + Trend Line + Primary Quick Actions */}
        <LiquidCard
          variant="hero"
          className="xl:col-span-4 p-6 flex flex-col justify-between gap-5"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="h-9 w-9 rounded-[9999px] bg-[rgba(20,13,10,0.14)] border border-[rgba(20,13,10,0.22)] flex items-center justify-center shrink-0">
                  <Inbox className="h-4 w-4 text-[#140D0A]" aria-hidden="true" />
                </span>
                <span className="text-[13.5px] font-semibold text-[#140D0A]">
                  New enquiries
                </span>
              </div>
              <Link
                href="/leads"
                className="rounded-[9999px] bg-[rgba(20,13,10,0.14)] hover:bg-[rgba(20,13,10,0.22)] border border-[rgba(20,13,10,0.18)] px-3 py-1 text-[11.5px] font-semibold text-[#140D0A] tabular-nums transition-colors"
              >
                {scopedLeads.length} total leads
              </Link>
            </div>

            <div className="flex items-end justify-between gap-4">
              <div>
                <div className="text-[48px] sm:text-[52px] font-bold tracking-[-0.03em] leading-none text-[#140D0A] tabular-nums">
                  {loading ? "—" : newEnquiriesCount}
                </div>
                <p className="text-[12.5px] font-medium text-[#140D0A]/80 mt-2">
                  Uncontacted prospects awaiting first call
                </p>
              </div>

              {sparklineGeometry.hasValues && (
                <div className="shrink-0 text-right">
                  <svg
                    width="126"
                    height="42"
                    viewBox="0 0 220 42"
                    className="overflow-visible"
                    aria-label="6-month enquiries trend"
                  >
                    <polygon
                      points={sparklineGeometry.area}
                      fill="rgba(20, 13, 10, 0.14)"
                    />
                    <polyline
                      fill="none"
                      stroke="#140D0A"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={sparklineGeometry.line}
                    />
                  </svg>
                  <p className="text-[10.5px] font-semibold text-[#140D0A]/75 mt-1">
                    6-mo inflow
                  </p>
                </div>
              )}
            </div>

            {/* Real uncontacted share progress bar */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-[11.5px] font-semibold text-[#140D0A]/85 tabular-nums">
                <span>Uncontacted share of leads</span>
                <span>{loading ? "—" : `${uncontactedLeadShare}%`}</span>
              </div>
              <div className="h-1.5 rounded-[9999px] bg-[rgba(20,13,10,0.18)] overflow-hidden">
                <div
                  className="h-full rounded-[9999px] bg-[#140D0A] transition-all duration-300"
                  style={{ width: `${uncontactedLeadShare}%` }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setNewLeadOpen(true)}
              className="h-10 rounded-[9999px] bg-[#140D0A] hover:bg-[#1E130D] hover:-translate-y-[1px] text-[#FBF3EA] border border-[rgba(246,215,176,0.34)] px-4 text-[13px] font-semibold inline-flex items-center justify-center gap-2 shadow-[inset_0_1px_0_rgba(246,215,176,0.42),0_12px_24px_-6px_rgba(14,7,4,0.82)] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#140D0A]"
            >
              <Plus className="h-4 w-4 text-[#F4A261]" aria-hidden="true" />
              <span>New lead</span>
            </button>
            <button
              type="button"
              onClick={() => setApptModalOpen(true)}
              className="h-10 rounded-[9999px] bg-[rgba(20,13,10,0.22)] hover:bg-[rgba(20,13,10,0.34)] hover:-translate-y-[1px] text-[#140D0A] border border-[rgba(20,13,10,0.34)] px-3 text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 shadow-[inset_0_1px_0_rgba(251,243,234,0.52),0_8px_16px_-6px_rgba(14,7,4,0.45)] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#140D0A]"
            >
              <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Book session</span>
            </button>
          </div>
        </LiquidCard>

        {/* 2. QUIETER LIQUID GLASS METRICS COLUMN: Asymmetric 2 Compact + 1 Wide Copper Anchor */}
        <div className="xl:col-span-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-5">
          {loading ? (
            <>
              <div className="pw-liquid-card p-5 h-[108px] animate-pulse" />
              <div className="pw-liquid-card p-5 h-[108px] animate-pulse" />
              <div className="pw-liquid-card sm:col-span-2 xl:col-span-1 p-5 h-[116px] animate-pulse" />
            </>
          ) : (
            <>
              <LiquidCard variant="glass" className="p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href="/students"
                    className="text-[12.5px] font-medium text-[#C9B5A6] hover:text-[#FBF3EA] transition-colors"
                  >
                    Active students
                  </Link>
                  <GraduationCap className="h-4 w-4 text-[#F6D7B0]" aria-hidden="true" />
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="text-[30px] font-bold tracking-tight text-[#FBF3EA] tabular-nums leading-none">
                    {activeStudentsCount}
                  </span>
                  <span className="text-[11.5px] text-[#C9B5A6] tabular-nums">
                    of {totalStudentsCount} total ({activeStudentsPct}%)
                  </span>
                </div>
                <div className="mt-3 h-1.5 rounded-[9999px] bg-[rgba(246,215,176,0.12)] overflow-hidden">
                  <div
                    className="h-full rounded-[9999px] bg-[#F4A261]"
                    style={{ width: `${activeStudentsPct}%` }}
                  />
                </div>
              </LiquidCard>

              <LiquidCard variant="glass" className="p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href="/applications"
                    className="text-[12.5px] font-medium text-[#C9B5A6] hover:text-[#FBF3EA] transition-colors"
                  >
                    Open applications
                  </Link>
                  <FileText className="h-4 w-4 text-[#F4A261]" aria-hidden="true" />
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="text-[30px] font-bold tracking-tight text-[#FBF3EA] tabular-nums leading-none">
                    {openApplicationsCount}
                  </span>
                  <span className="text-[11.5px] text-[#C9B5A6] tabular-nums">
                    of {totalAppsCount} apps ({openAppsPct}%)
                  </span>
                </div>
                <div className="mt-3 h-1.5 rounded-[9999px] bg-[rgba(246,215,176,0.12)] overflow-hidden">
                  <div
                    className="h-full rounded-[9999px] bg-[#E8742C]"
                    style={{ width: `${openAppsPct}%` }}
                  />
                </div>
              </LiquidCard>

              <LiquidCard
                variant="glass"
                className="sm:col-span-2 xl:col-span-1 p-5 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href="/payments"
                    className="text-[12.5px] font-medium text-[#C9B5A6] hover:text-[#FBF3EA] transition-colors"
                  >
                    Payments due
                  </Link>
                  <CreditCard className="h-4 w-4 text-[#E8742C]" aria-hidden="true" />
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="text-[28px] font-bold tracking-tight text-[#F6D7B0] tabular-nums leading-none">
                    ₹{paymentsDueTotal.toLocaleString("en-IN")}
                  </span>
                  <span className="text-[11.5px] text-[#C9B5A6] tabular-nums">
                    {scopedPayments.length} unpaid invoice{scopedPayments.length === 1 ? "" : "s"}
                  </span>
                </div>
                <div className="mt-3 space-y-1">
                  <div className="h-1.5 rounded-[9999px] bg-[rgba(246,215,176,0.12)] overflow-hidden">
                    <div
                      className="h-full rounded-[9999px] bg-[linear-gradient(90deg,#C2531C_0%,#F6D7B0_100%)]"
                      style={{ width: `${unpaidSettlementPct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#C9B5A6] tabular-nums">
                    {unpaidSettlementPct}% settled on open invoices
                  </p>
                </div>
              </LiquidCard>
            </>
          )}
        </div>

        {/* 3. LIQUID GRADIENT BAR CHART: Enquiries & Enrolments */}
        <LiquidCard variant="glass" className="xl:col-span-5 p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="text-[17px] font-semibold text-[#FBF3EA] tracking-tight">
                Enquiries &amp; enrolments
              </h2>
              <p className="text-[12px] text-[#C9B5A6] mt-0.5">
                Last 6 months from live leads &amp; student records
              </p>
            </div>
            <div className="flex items-center gap-3.5 text-[11.5px] font-medium text-[#C9B5A6] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#E8742C]" />
                Enquiries
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#F6D7B0]" />
                Students
              </span>
            </div>
          </div>

          {!mounted || loading ? (
            <div className="h-[248px] w-full rounded-[20px] bg-[rgba(246,215,176,0.06)] animate-pulse" />
          ) : !hasMonthlyChartData ? (
            <LiquidCompactEmpty
              kind="chart"
              sentence="No enquiry or student activity recorded over the last 6 months yet."
              actionLabel="Add lead"
              onAction={() => setNewLeadOpen(true)}
            />
          ) : (
            <TodayEnquiriesChart data={monthlySeries} />
          )}
        </LiquidCard>
      </div>

      {/* SECOND BENTO ROW */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Follow-ups & Tasks, Pending Docs, Stage Breakdown, Appointments */}
        <div className="lg:col-span-5 space-y-6">
          {/* Today's follow-ups + Overdue tasks + Pending documents */}
          <LiquidCard variant="glass" className="p-6 space-y-5">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[13px] font-medium text-[#C9B5A6]">
                  Today&apos;s follow-ups &amp; due tasks
                </p>
                <Link
                  href="/tasks?filter=followups"
                  className="text-[12px] font-semibold text-[#F4A261] hover:text-[#F6D7B0] transition-colors"
                >
                  View all
                </Link>
              </div>
              <div className="mt-2 flex items-baseline gap-3">
                <span className="text-[36px] font-bold tracking-tight text-[#FBF3EA] tabular-nums leading-none">
                  {loading ? "—" : scopedTasks.length}
                </span>
                <span className="text-[12.5px] text-[#C9B5A6] tabular-nums">
                  {overdueTasks.length} overdue · {dueTodayCount} due today
                </span>
              </div>
              {!loading && scopedTasks.length > 0 && (
                <div className="mt-3 h-1.5 rounded-[9999px] bg-[rgba(246,215,176,0.12)] overflow-hidden">
                  <div
                    className="h-full rounded-[9999px] bg-[#C2531C]"
                    style={{ width: `${followUpOverduePct}%` }}
                  />
                </div>
              )}
            </div>

            {/* Overdue tasks sub-list */}
            <div className="pt-4 border-t border-[rgba(246,215,176,0.12)] space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold text-[#FBF3EA]">
                  Overdue tasks ({overdueTasks.length})
                </h2>
                <Link
                  href="/tasks"
                  className="text-[12px] font-medium text-[#C9B5A6] hover:text-[#FBF3EA]"
                >
                  All tasks
                </Link>
              </div>
              {loading ? (
                <div className="text-[12px] text-[#C9B5A6] py-2">Loading tasks...</div>
              ) : overdueTasks.length === 0 ? (
                <LiquidCompactEmpty
                  kind="tasks"
                  sentence="No overdue tasks waiting for follow-up."
                  actionLabel="Open tasks"
                  actionHref="/tasks"
                />
              ) : (
                <ul className="space-y-2">
                  {overdueTasks.slice(0, 3).map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between gap-2.5 rounded-[18px] border border-[rgba(246,215,176,0.16)] bg-[rgba(14,8,5,0.68)] shadow-[inset_0_2px_8px_rgba(10,5,3,0.78)] px-3.5 py-2.5"
                    >
                      <Link href={t.href} className="min-w-0 flex-1">
                        <p className="text-[13px] font-medium text-[#FBF3EA] truncate">
                          {t.title}
                        </p>
                        <p className="text-[11.5px] text-[#F4A261] truncate tabular-nums">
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
            <div className="pt-4 border-t border-[rgba(246,215,176,0.12)] space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold text-[#FBF3EA]">
                  Pending documents ({scopedDocs.length})
                </h2>
                <Link
                  href="/students?tab=pending-documents"
                  className="text-[12px] font-medium text-[#C9B5A6] hover:text-[#FBF3EA]"
                >
                  All docs
                </Link>
              </div>
              {loading ? (
                <div className="text-[12px] text-[#C9B5A6] py-2">Loading documents...</div>
              ) : scopedDocs.length === 0 ? (
                <LiquidCompactEmpty
                  kind="docs"
                  sentence="Every student document in review is up to date."
                  actionLabel="Documents"
                  actionHref="/documents"
                />
              ) : (
                <ul className="space-y-2">
                  {scopedDocs.slice(0, 3).map((d) => (
                    <li
                      key={d.id}
                      className="flex items-center justify-between gap-2.5 rounded-[18px] border border-[rgba(246,215,176,0.16)] bg-[rgba(14,8,5,0.68)] shadow-[inset_0_2px_8px_rgba(10,5,3,0.78)] px-3.5 py-2.5"
                    >
                      <Link href={d.href} className="min-w-0 flex-1">
                        <p className="text-[13px] font-medium text-[#FBF3EA] truncate">
                          {d.title}
                        </p>
                        <p className="text-[11.5px] text-[#C9B5A6] truncate">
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
                          className="text-[12px] font-semibold text-[#F4A261] hover:text-[#F6D7B0] px-2 py-1"
                        >
                          Open
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </LiquidCard>

          {/* Applications by stage */}
          <LiquidCard variant="glass" className="p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[16px] font-semibold text-[#FBF3EA]">
                  Applications by stage
                </h2>
                <p className="text-[12px] text-[#C9B5A6]">
                  {scopedApps.length} total application{scopedApps.length === 1 ? "" : "s"}
                </p>
              </div>
              <Link
                href="/applications"
                className="text-[12px] font-semibold text-[#F4A261] hover:text-[#F6D7B0]"
              >
                Open pipeline
              </Link>
            </div>

            {loading ? (
              <div className="space-y-3 py-2">
                <div className="h-3 rounded-full bg-[rgba(246,215,176,0.12)] animate-pulse" />
                <div className="h-3 rounded-full bg-[rgba(246,215,176,0.12)] animate-pulse" />
                <div className="h-3 rounded-full bg-[rgba(246,215,176,0.12)] animate-pulse" />
              </div>
            ) : scopedApps.length === 0 ? (
              <LiquidCompactEmpty
                kind="apps"
                sentence="Applications grouped by stage will show here once created."
                actionLabel="Applications"
                actionHref="/applications"
              />
            ) : (
              <div className="space-y-3.5">
                {stageBreakdown.map((st) => (
                  <div key={st.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-[#FBF3EA]">{st.label}</span>
                      <span className="text-[#C9B5A6] tabular-nums">
                        <strong className="text-[#FBF3EA]">{st.count}</strong> ({st.pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-[9999px] bg-[rgba(246,215,176,0.12)] overflow-hidden">
                      <div
                        className={`h-full rounded-[9999px] ${st.color}`}
                        style={{ width: `${st.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </LiquidCard>

          {/* Today's appointments */}
          <LiquidCard variant="glass" className="p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[16px] font-semibold text-[#FBF3EA]">
                  Today&apos;s appointments ({scopedAppointments.length})
                </h2>
                <p className="text-[12px] text-[#C9B5A6]">
                  Counselling sessions scheduled for today
                </p>
              </div>
              <Link
                href="/appointments"
                className="text-[12px] font-semibold text-[#F4A261] hover:text-[#F6D7B0]"
              >
                Calendar
              </Link>
            </div>

            {loading ? (
              <div className="text-[12px] text-[#C9B5A6] py-3">
                Loading appointments...
              </div>
            ) : scopedAppointments.length === 0 ? (
              <LiquidCompactEmpty
                kind="appointments"
                sentence="No counselling sessions scheduled for today yet."
                actionLabel="Book session"
                onAction={() => setApptModalOpen(true)}
              />
            ) : (
              <ul className="space-y-2.5">
                {scopedAppointments.map((apt) => (
                  <li
                    key={apt.id}
                    className="flex items-center justify-between gap-3 rounded-[18px] border border-[rgba(246,215,176,0.16)] bg-[rgba(14,8,5,0.68)] shadow-[inset_0_2px_8px_rgba(10,5,3,0.78)] px-4 py-3"
                  >
                    <Link href={apt.href} className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-bold text-[#F4A261] tabular-nums shrink-0">
                          {apt.timeLabel}
                        </span>
                        <span className="text-[13px] font-semibold text-[#FBF3EA] truncate">
                          {apt.studentName}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#C9B5A6] truncate mt-0.5">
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
          </LiquidCard>
        </div>

        {/* RIGHT COLUMN: Opaque Readable Glass Table for Recent Leads */}
        <div className="lg:col-span-7">
          <LiquidCard variant="opaque" className="p-0">
            {loading ? (
              <PwTableSkeleton rows={6} columns={4} />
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
                className="border-0 bg-transparent shadow-none rounded-none"
                emptyTitle="No leads match your filters"
                emptyDescription="Clear search filters or add a new lead to get started."
                emptyActionLabel={
                  leadSearch || leadStatusFilter !== "ALL" ? "Reset filters" : "New lead"
                }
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
          </LiquidCard>
        </div>
      </div>

      {/* Book Appointment Modal (lazy loaded on demand) */}
      {apptModalOpen && (
        <AppointmentFormModal
          open={apptModalOpen}
          onOpenChange={setApptModalOpen}
          onCreated={() => {
            invalidateCachePrefix("today:")
            invalidateCachePrefix("appointments:")
            loadTodayData()
          }}
        />
      )}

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
