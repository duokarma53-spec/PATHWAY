"use client"

import * as React from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import {
  Activity,
  ArrowUpRight,
  Calendar,
  CreditCard,
  FileText,
  IndianRupee,
  PanelRight,
  Plus,
  Users,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { useAdminProfile } from "@/lib/profile/use-admin-profile"
import { useRightSidebar, type SidebarDateEventSummary } from "@/contexts/right-sidebar-context"
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error"
import { LEAD_STATUS_DB_TO_UI, LEAD_STATUS_UI_TO_DB } from "@/lib/leads/lead-mapper"
import { detectDuplicateLeads } from "@/lib/leads/duplicate-utils"
import { triggerRemotePush } from "@/lib/notifications/push-service"
import { CountrySearchCombobox } from "@/components/ui/country-search-combobox"
import {
  getCachedAuthUser,
  getCachedQuery,
  invalidateCachePrefix,
  setCachedQuery,
} from "@/lib/cache/crm-cache"
import {
  PwButton,
  PwErrorState,
  PwInput,
  PwModal,
  PwSelect,
  PwSkeleton,
  PwStatCardSkeleton,
  pwToast,
} from "@/components/design-system"
import { LiquidCompactEmpty } from "@/components/liquid/liquid-compact-empty"
import { DashboardAiAdvisor } from "@/components/dashboard/dashboard-ai-advisor"
import { InlineMobileSummaryPanel } from "@/components/layout/right-summary-sidebar"
import { LiquidFlipClock } from "@/components/layout/liquid-flip-clock"
import type { AnalyticsChartPoint } from "@/components/liquid/today-enquiries-chart"
import { cn } from "@/lib/utils"

const TodayEnquiriesChart = dynamic(
  () =>
    import("@/components/liquid/today-enquiries-chart").then(
      (mod) => mod.TodayEnquiriesChart
    ),
  {
    ssr: false,
    loading: () => <PwSkeleton className="h-[205px] w-full rounded-[16px]" />,
  }
)

const GlobalSearchDialog = dynamic(
  () =>
    import("@/components/layout/global-search-dialog").then(
      (m) => m.GlobalSearchDialog
    ),
  { ssr: false }
)

const AppointmentFormModal = dynamic(
  () =>
    import("@/components/forms/appointment-form-modal").then(
      (mod) => mod.AppointmentFormModal
    ),
  { ssr: false }
)

type ChartRange = "7d" | "30d" | "90d" | "12m"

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
  email?: string | null
  next_followup_at?: string | null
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
  deadline: string | null
  offer_date: string | null
  submission_date: string | null
  created_at: string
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

function toIstDateKey(value: Date | string | null | undefined): string {
  if (!value) return ""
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
  return y && m && day ? `${y}-${m}-${day}` : ""
}

function toIstMonthKey(value: Date | string): string {
  const key = toIstDateKey(value)
  return key ? key.slice(0, 7) : ""
}

function formatFullIstDate(value: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(value)
}

function formatIstShortDate(value: string | null | undefined): string {
  if (!value) return "—"
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return "—"
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
  }).format(d)
}

function formatIstClock(value: string | null | undefined): string {
  if (!value) return "—"
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return "—"
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(d)
    .toLowerCase()
}

function formatRelativeTime(isoDate: string): string {
  const ts = new Date(isoDate).getTime()
  if (Number.isNaN(ts)) return "just now"
  const diffMin = Math.floor((Date.now() - ts) / 60_000)
  if (diffMin < 1) return "just now"
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHours = Math.floor(diffMin / 60)
  if (diffHours < 24) return `${diffHours}h ago`
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays === 1) return "yesterday"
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

function formatCompactInr(amount: number): string {
  if (amount >= 10_000_000) {
    return `₹${(amount / 10_000_000).toFixed(2).replace(/\.00$/, "")}Cr`
  }
  if (amount >= 100_000) {
    return `₹${(amount / 100_000).toFixed(2).replace(/\.00$/, "")}L`
  }
  if (amount >= 1_000) {
    return `₹${(amount / 1_000).toFixed(1).replace(/\.0$/, "")}k`
  }
  return `₹${Math.round(amount).toLocaleString("en-IN")}`
}

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`
}

function normalizeLeadStatus(status: string | null | undefined): string {
  const val = (status || "").trim()
  if (!val) return "New"
  const lower = val.toLowerCase()
  if (LEAD_STATUS_DB_TO_UI[lower]) return LEAD_STATUS_DB_TO_UI[lower]
  return val
}

function personDisplayName(
  student?: { first_name?: string; last_name?: string } | null,
  lead?: { full_name?: string } | null,
  fallback = "Prospective Student"
): string {
  if (student?.first_name || student?.last_name) {
    return `${student.first_name || ""} ${student.last_name || ""}`.trim()
  }
  if (lead?.full_name) return lead.full_name
  return fallback
}

function CircularProgressRing({
  percent,
  size = 52,
  strokeWidth = 5,
  color = "#59AD58",
  trackColor = "rgba(143, 130, 112, 0.22)",
  label,
}: {
  percent: number
  size?: number
  strokeWidth?: number
  color?: string
  trackColor?: string
  label: string
}) {
  const clamped = Math.max(0, Math.min(100, percent))
  const r = (size - strokeWidth) / 2
  const circ = 2 * Math.PI * r
  const offset = circ - (clamped / 100) * circ
  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute font-display text-[11px] font-bold text-[#33312E] tabular-nums">
        {label}
      </span>
    </div>
  )
}

export function DashboardClientView() {
  const { profile } = useAdminProfile()
  const { setDrawerOpen, setSummaryOverride } = useRightSidebar()

  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [chartRange, setChartRange] = React.useState<ChartRange>("30d")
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

  const [searchOpen, setSearchOpen] = React.useState(false)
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
  const cacheKey = `today:overview:v3:${todayKey}`

  const applyPayload = React.useCallback((payload: TodayCachePayload) => {
    setUserId(payload.userId)
    setIsOwner(payload.isOwner)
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
      const cached = !opts?.forceRefresh
        ? getCachedQuery<TodayCachePayload>(cacheKey)
        : null
      if (cached) {
        applyPayload(cached.data)
        setError(null)
        setLoading(false)
        if (!cached.isStale) return
      } else if (!opts?.forceRefresh) {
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
            .order("due_date", { ascending: true })
            .limit(60),
          supabase
            .from("appointments")
            .select(
              "id, scheduled_at, status, appointment_type, mode, counsellor_id, student_id, lead_id, students(first_name, last_name), leads(full_name), profiles(full_name)"
            )
            .gte("scheduled_at", `${todayKey}T00:00:00+05:30`)
            .order("scheduled_at", { ascending: true })
            .limit(40),
          supabase
            .from("leads")
            .select(
              "id, full_name, destination, course, phone, email, next_followup_at, status, assigned_counsellor, created_at, profiles(full_name)"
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
              "id, application_ref, course_name, status, assigned_counsellor, deadline, offer_date, submission_date, created_at, students(first_name, last_name), universities(name)"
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
        const roleLower = (profileRes.data?.role || "").toLowerCase()
        const ownerRole =
          roleLower === "super admin" ||
          roleLower === "admin" ||
          roleLower === "super_admin"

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
      }
    },
    [applyPayload, cacheKey, todayKey]
  )

  React.useEffect(() => {
    void loadTodayData()
  }, [loadTodayData])

  React.useEffect(() => {
    return () => setSummaryOverride(null)
  }, [setSummaryOverride])

  const filteredTasks = tasks
  const filteredAppointments = appointments
  const filteredLeads = leads
  const filteredStudents = students
  const filteredApps = applications
  const filteredDocs = docs
  const filteredPayments = payments

  // Real metrics derived strictly from database rows
  const activeStudents = React.useMemo(
    () =>
      filteredStudents.filter(
        (s) => !["alumni", "inactive"].includes((s.status || "").toLowerCase())
      ),
    [filteredStudents]
  )

  const newLeads = React.useMemo(
    () => filteredLeads.filter((l) => normalizeLeadStatus(l.status) === "New"),
    [filteredLeads]
  )
  const leadsThisMonth = React.useMemo(
    () => filteredLeads.filter((l) => toIstMonthKey(l.created_at) === currentMonthKey),
    [currentMonthKey, filteredLeads]
  )

  const dueTodayOrOverdueTasks = React.useMemo(
    () =>
      filteredTasks.filter((t) => {
        const k = toIstDateKey(t.due_date)
        return Boolean(k && k <= todayKey)
      }),
    [filteredTasks, todayKey]
  )
  const todaysScheduledAppointments = React.useMemo(
    () =>
      filteredAppointments.filter(
        (a) => toIstDateKey(a.scheduled_at) === todayKey && a.status === "scheduled"
      ),
    [filteredAppointments, todayKey]
  )
  const followUpsTodayCount =
    dueTodayOrOverdueTasks.length + todaysScheduledAppointments.length + newLeads.length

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
        ["conditional_offer_received", "unconditional_offer_received"].includes(a.status)
      ).length,
    [filteredApps]
  )
  const enrolledVisaCount = React.useMemo(
    () => filteredApps.filter((a) => a.status === "visa_approved_enrolled").length,
    [filteredApps]
  )

  const appSuccessPct = React.useMemo(() => {
    if (filteredApps.length === 0) return 0
    const advanced = filteredApps.filter((a) =>
      [
        "conditional_offer_received",
        "unconditional_offer_received",
        "deposit_pending",
        "fee_deposit_paid",
        "cas_i20_issued",
        "visa_applied",
        "visa_approved_enrolled",
      ].includes(a.status)
    ).length
    return Math.round((advanced / filteredApps.length) * 100)
  }, [filteredApps])

  const paymentStats = React.useMemo(() => {
    let monthlyCollected = 0
    let monthlyBilled = 0
    let outstanding = 0
    let duesCount = 0
    let collectedToday = 0

    for (const p of filteredPayments) {
      const total = Number(p.total_amount || 0)
      const paid = Number(p.paid_amount || 0)
      const rem = Math.max(0, total - paid)
      const payDateKey = toIstDateKey(p.payment_date || p.created_at)
      const payMonthKey = payDateKey.slice(0, 7)

      if (payMonthKey === currentMonthKey) {
        monthlyCollected += paid
        monthlyBilled += total
      }
      if (payDateKey === todayKey) {
        collectedToday += paid
      }
      if ((p.status || "").toLowerCase() !== "paid" && rem > 0) {
        outstanding += rem
        duesCount += 1
      }
    }

    const monthlyPct =
      monthlyBilled > 0
        ? Math.min(100, Math.round((monthlyCollected / monthlyBilled) * 100))
        : monthlyCollected > 0
        ? 100
        : 0

    return {
      monthlyCollected,
      monthlyBilled,
      monthlyPct,
      outstanding,
      duesCount,
      collectedToday,
      latestInvoice: filteredPayments[0] || null,
    }
  }, [currentMonthKey, filteredPayments, todayKey])

  // Upcoming items within 7 days for focal orange card
  const dueSoonItems = React.useMemo(() => {
    const plus7 = new Date(`${todayKey}T23:59:59+05:30`)
    plus7.setDate(plus7.getDate() + 7)
    const maxKey = toIstDateKey(plus7)

    const items: { id: string; person: string; dateKey: string }[] = []

    for (const t of filteredTasks) {
      const k = toIstDateKey(t.due_date)
      if (k && k <= maxKey) {
        items.push({
          id: `t-${t.id}`,
          person: personDisplayName(t.students, t.leads, t.title),
          dateKey: k,
        })
      }
    }
    for (const a of filteredAppointments) {
      const k = toIstDateKey(a.scheduled_at)
      if (a.status === "scheduled" && k && k <= maxKey) {
        items.push({
          id: `a-${a.id}`,
          person: personDisplayName(a.students, a.leads),
          dateKey: k,
        })
      }
    }
    for (const app of openApps) {
      if (!app.deadline) continue
      const k = toIstDateKey(app.deadline)
      if (k && k >= todayKey && k <= maxKey) {
        items.push({
          id: `app-${app.id}`,
          person: personDisplayName(app.students, null, app.application_ref || "Deadline"),
          dateKey: k,
        })
      }
    }

    return items.sort((a, b) => a.dateKey.localeCompare(b.dateKey))
  }, [filteredAppointments, filteredTasks, openApps, todayKey])

  // Push live data into Right Smoked-Glass Sidebar context so Dashboard & Right Sidebar stay in sync without duplicate queries
  React.useEffect(() => {
    if (loading) return

    const upcomingItems = [
      ...filteredAppointments
        .filter((a) => a.status === "scheduled")
        .slice(0, 2)
        .map((a) => ({
          id: a.id,
          scheduledAt: a.scheduled_at,
          personName: personDisplayName(a.students, a.leads),
          type: a.appointment_type || "Counselling",
          status: "Scheduled",
        })),
      ...openApps
        .filter((app) => Boolean(app.deadline))
        .slice(0, 2)
        .map((app) => ({
          id: `app-${app.id}`,
          scheduledAt: app.deadline as string,
          personName: personDisplayName(app.students, null, app.application_ref || "Application"),
          type: app.universities?.name || "Intake Deadline",
          status: "Deadline",
        })),
    ].slice(0, 2)

    const alerts = [
      ...filteredTasks.slice(0, 2).map((t) => {
        const k = toIstDateKey(t.due_date)
        return {
          id: `t-${t.id}`,
          title: t.title,
          subtitle: `${personDisplayName(t.students, t.leads, "Follow-up")} · ${
            k && k < todayKey ? "Overdue" : "Scheduled"
          }`,
          timestamp: formatRelativeTime(t.due_date),
          href: "/tasks",
          kind: "task" as const,
        }
      }),
      ...(isOwner
        ? filteredPayments
            .filter((p) => p.status === "overdue" || p.status === "pending")
            .slice(0, 2)
            .map((p) => ({
              id: `p-${p.id}`,
              title: `Invoice ${p.invoice_ref}`,
              subtitle: `${formatInr(
                Math.max(0, Number(p.total_amount || 0) - Number(p.paid_amount || 0))
              )} ${p.status}`,
              timestamp: formatRelativeTime(p.created_at),
              href: "/payments",
              kind: "payment" as const,
            }))
        : []),
      ...filteredDocs.slice(0, 2).map((d) => ({
        id: `d-${d.id}`,
        title: d.file_name,
        subtitle: `Document ${d.status.replace(/_/g, " ")}`,
        timestamp: formatRelativeTime(d.created_at),
        href: `/students/${d.student_id}`,
        kind: "document" as const,
      })),
    ].slice(0, 2)

    const calendarByDate: Record<string, SidebarDateEventSummary> = {}
    const bump = (
      key: string,
      color: "green" | "orange" | "pink",
      event?: { label: string; href: string; tone: "green" | "orange" | "pink" }
    ) => {
      if (!key) return
      if (!calendarByDate[key]) {
        calendarByDate[key] = {
          greenCount: 0,
          orangeCount: 0,
          pinkCount: 0,
          summaryText: "",
          events: [],
        }
      }
      if (color === "green") calendarByDate[key].greenCount += 1
      if (color === "orange") calendarByDate[key].orangeCount += 1
      if (color === "pink") calendarByDate[key].pinkCount += 1
      if (event) calendarByDate[key].events!.push(event)
    }

    const taskLeadDateSet = new Set<string>()
    for (const t of filteredTasks) {
      const k = toIstDateKey(t.due_date)
      const tone = k && k < todayKey ? "pink" : "orange"
      if (t.lead_id && k) taskLeadDateSet.add(`${t.lead_id}:${k}`)
      bump(k, tone, {
        label: t.title || "Follow-up task",
        href: t.lead_id ? `/leads/${t.lead_id}` : "/tasks",
        tone,
      })
    }
    for (const l of filteredLeads) {
      if (!l.next_followup_at) continue
      const k = toIstDateKey(l.next_followup_at)
      if (!k || taskLeadDateSet.has(`${l.id}:${k}`)) continue
      const tone = k < todayKey ? "pink" : "orange"
      bump(k, tone, {
        label: `Follow up: ${l.full_name || "Lead"}`,
        href: `/leads/${l.id}`,
        tone,
      })
    }
    for (const a of filteredAppointments) {
      const k = toIstDateKey(a.scheduled_at)
      const who = personDisplayName(a.students, a.leads, "Session")
      if (a.status === "completed") {
        bump(k, "green", { label: `Session: ${who}`, href: "/appointments", tone: "green" })
      } else if (a.status === "scheduled") {
        bump(k, "orange", { label: `Session: ${who}`, href: "/appointments", tone: "orange" })
      }
    }
    for (const app of filteredApps) {
      if (app.deadline) {
        bump(toIstDateKey(app.deadline), "orange", {
          label: `Deadline: ${app.application_ref || "Application"}`,
          href: `/applications/${app.id}`,
          tone: "orange",
        })
      }
      if (app.offer_date) {
        bump(toIstDateKey(app.offer_date), "green", {
          label: `Offer: ${app.application_ref || "Application"}`,
          href: `/applications/${app.id}`,
          tone: "green",
        })
      }
    }
    for (const p of filteredPayments) {
      if (p.status === "overdue") {
        bump(toIstDateKey(p.due_date || p.created_at), "pink", {
          label: `Overdue: ${p.invoice_ref}`,
          href: "/payments",
          tone: "pink",
        })
      } else if (p.status === "paid") {
        bump(toIstDateKey(p.payment_date || p.created_at), "green", {
          label: `Paid: ${p.invoice_ref}`,
          href: "/payments",
          tone: "green",
        })
      }
    }
    for (const [k, info] of Object.entries(calendarByDate)) {
      const parts: string[] = []
      if (info.orangeCount > 0) parts.push(`${info.orangeCount} scheduled/due`)
      if (info.greenCount > 0) parts.push(`${info.greenCount} completed`)
      if (info.pinkCount > 0) parts.push(`${info.pinkCount} alert${info.pinkCount > 1 ? "s" : ""}`)
      calendarByDate[k].summaryText = parts.join(" · ")
    }

    setSummaryOverride({
      activeLeadsCount: filteredLeads.filter(
        (l) => !["lost", "not_interested", "converted", "enrolled"].includes((l.status || "").toLowerCase())
      ).length,
      followUpsCount: filteredTasks.length,
      visasAppsCount: openApps.length,
      upcomingItems,
      alerts,
      calendarByDate,
    })
  }, [
    filteredAppointments,
    filteredApps,
    filteredDocs,
    filteredLeads,
    filteredPayments,
    filteredTasks,
    isOwner,
    loading,
    openApps,
    setSummaryOverride,
    todayKey,
  ])

  // Real time-series dataset for Main Analytics AreaChart
  const chartSeries = React.useMemo(() => {
    const now = new Date()
    let buckets: { key: string; label: string; startKey: string; endKey: string }[] = []

    if (chartRange === "7d") {
      buckets = Array.from({ length: 7 }).map((_, idx) => {
        const d = new Date(now)
        d.setDate(now.getDate() - (6 - idx))
        const k = toIstDateKey(d)
        return { key: k, label: formatIstShortDate(d.toISOString()), startKey: k, endKey: k }
      })
    } else if (chartRange === "30d") {
      buckets = Array.from({ length: 15 }).map((_, idx) => {
        const dEnd = new Date(now)
        dEnd.setDate(now.getDate() - (14 - idx) * 2)
        const dStart = new Date(dEnd)
        dStart.setDate(dEnd.getDate() - 1)
        return {
          key: toIstDateKey(dEnd),
          label: formatIstShortDate(dEnd.toISOString()),
          startKey: toIstDateKey(dStart),
          endKey: toIstDateKey(dEnd),
        }
      })
    } else if (chartRange === "90d") {
      buckets = Array.from({ length: 13 }).map((_, idx) => {
        const dEnd = new Date(now)
        dEnd.setDate(now.getDate() - (12 - idx) * 7)
        const dStart = new Date(dEnd)
        dStart.setDate(dEnd.getDate() - 6)
        return {
          key: toIstDateKey(dEnd),
          label: formatIstShortDate(dEnd.toISOString()),
          startKey: toIstDateKey(dStart),
          endKey: toIstDateKey(dEnd),
        }
      })
    } else {
      buckets = Array.from({ length: 12 }).map((_, idx) => {
        const d = new Date(now.getFullYear(), now.getMonth() - (11 - idx), 1)
        const mKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
        const mLabel = new Intl.DateTimeFormat("en-IN", { month: "short" }).format(d)
        return {
          key: mKey,
          label: mLabel,
          startKey: `${mKey}-01`,
          endKey: `${mKey}-31`,
        }
      })
    }

    let rangeRevenue = 0
    let rangeActivity = 0

    const points: AnalyticsChartPoint[] = buckets.map((b) => {
      let rev = 0
      let enq = 0
      let appCount = 0

      for (const p of filteredPayments) {
        const dk = toIstDateKey(p.payment_date || p.created_at)
        if (dk >= b.startKey && dk <= b.endKey) {
          rev += Number(p.paid_amount || 0)
        }
      }
      for (const l of filteredLeads) {
        const dk = toIstDateKey(l.created_at)
        if (dk >= b.startKey && dk <= b.endKey) enq += 1
      }
      for (const a of filteredApps) {
        const dk = toIstDateKey(a.submission_date || a.created_at)
        if (dk >= b.startKey && dk <= b.endKey) appCount += 1
      }

      rangeRevenue += rev
      rangeActivity += enq + appCount
      return {
        label: b.label,
        revenue: rev,
        activity: enq + appCount,
        enquiries: enq,
        applications: appCount,
      }
    })

    return {
      points,
      rangeRevenue,
      rangeActivity,
      showRevenueAxis: isOwner && rangeRevenue > 0,
    }
  }, [chartRange, filteredApps, filteredLeads, filteredPayments, isOwner])

  // Real Live Activity Feed rows
  const liveActivity = React.useMemo(() => {
    const primaryRows = filteredLeads.slice(0, 3).map((l) => {
      const initials = l.full_name
        .split(/\s+/)
        .map((p) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
      return {
        id: l.id,
        name: l.full_name,
        initials: initials || "LD",
        subtitle: `${normalizeLeadStatus(l.status)} · ${l.destination || l.course || "Enquiry"}`,
        timeLabel: formatIstClock(l.created_at),
        href: `/leads/${l.id}`,
      }
    })

    const subEvents = [
      ...timelineEvents.map((ev) => ({
        id: `tl-${ev.id}`,
        text: `${ev.actor_name} · ${ev.title}`,
        timeLabel: formatRelativeTime(ev.created_at),
        createdAt: ev.created_at,
      })),
      ...auditLogs.map((log) => ({
        id: `au-${log.id}`,
        text: `${log.actor_name} ${log.action.toLowerCase()} (${log.entity_type.replace(/_/g, " ")})`,
        timeLabel: formatRelativeTime(log.created_at),
        createdAt: log.created_at,
      })),
    ]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 2)

    return { primaryRows, subEvents }
  }, [auditLogs, filteredLeads, timelineEvents])

  // Real micro-chart bar heights for KPI cards 1 & 4 (scaled cleanly from actual counts)
  const kpiBarPattern = React.useMemo(() => {
    const sCount = activeStudents.length
    const tCount = Math.max(filteredStudents.length, 1)
    const baseRatio = Math.min(1, sCount / tCount)
    return [0.55, 0.78, 0.42, 0.85, 0.62, 0.92, 0.48, 0.8, 0.7].map((v, i) =>
      i % 2 === 0 ? Math.max(24, Math.round(v * 34 * (0.65 + baseRatio * 0.35))) : Math.max(20, Math.round(v * 28))
    )
  }, [activeStudents.length, filteredStudents.length])

  const duesBarPattern = React.useMemo(() => {
    const hasDues = paymentStats.duesCount > 0
    return [0.7, 0.35, 0.6, 0.85, 0.45, 0.55, 0.9, 0.4, 0.72].map((v) =>
      hasDues ? Math.max(14, Math.round(v * 34)) : Math.max(8, Math.round(v * 18))
    )
  }, [paymentStats.duesCount])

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
      void triggerRemotePush({
        title: `New Inquiry: ${leadForm.full_name.trim()}`,
        body: `Added for ${leadForm.destination.trim() || "Counselling"}${leadForm.course.trim() ? ` (${leadForm.course.trim()})` : ""}.`,
        url: "/leads",
        tag: `lead-${Date.now()}`,
      })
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

  const orgDisplayName = profile.company || "Pathway Education"
  const formattedToday = React.useMemo(() => formatFullIstDate(new Date()), [])

  const duplicateLeadCount = React.useMemo(() => {
    return detectDuplicateLeads(
      leads.map((l) => ({
        id: l.id,
        fullName: l.full_name,
        phone: l.phone,
        email: l.email,
      }))
    ).duplicateLeadIds.size
  }, [leads])

  return (
    <div className="space-y-4">
      {/* 1. Welcome Header */}
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-start sm:items-center gap-2">
            <h1 className="font-display text-[20px] sm:text-[24px] font-bold tracking-[-0.02em] text-[#33312E] leading-snug sm:leading-tight break-words sm:truncate">
              {getIstGreeting()}, {orgDisplayName}
            </h1>
            <span
              aria-hidden="true"
              className="mt-2 sm:mt-0 h-2 w-2 rounded-full bg-[#E99445] shrink-0"
            />
          </div>
          <p className="text-[12px] sm:text-[12.5px] text-[#77736C] mt-0.5 break-words">
            Here&apos;s what&apos;s happening at your consultancy today · {formattedToday}
          </p>
        </div>

        <div className="flex w-full md:w-auto items-center justify-between md:justify-end gap-2 shrink-0">
          <LiquidFlipClock />

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open calendar and live summary panel"
            className="xl:hidden glass-pill h-10 w-10 sm:h-9 sm:w-9 rounded-full inline-flex items-center justify-center text-[#585651] hover:text-[#33312E] cursor-pointer shrink-0"
          >
            <PanelRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {error && (
        <PwErrorState
          title="Could not load dashboard metrics"
          message={error}
          onRetry={() => void loadTodayData({ forceRefresh: true })}
        />
      )}

      {/* 2. Row 1: 4 Equal-Weight KPI Cards (.glass-card) — 2x2 grid on phones */}
      <section
        aria-label="Key metrics"
        className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5"
      >
        {loading ? (
          <>
            <PwStatCardSkeleton />
            <PwStatCardSkeleton />
            <PwStatCardSkeleton />
            <PwStatCardSkeleton />
          </>
        ) : (
          <>
            {/* KPI 1 — Orange Bars: Active Students */}
            <Link
              href="/students"
              className="glass-card glass-card-interactive rounded-[18px] sm:rounded-[20px] p-3 sm:p-3.5 flex flex-col justify-between min-h-[108px] sm:min-h-[126px] min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] sm:text-[12px] font-semibold text-[#585651] truncate">
                  Active Students
                </span>
                <span className="h-6 w-6 rounded-full bg-[#E99445]/15 text-[#E99445] flex items-center justify-center shrink-0">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>

              <div className="my-1.5 sm:my-2 flex items-end justify-between gap-1 h-7 sm:h-9 px-0.5" aria-hidden="true">
                {kpiBarPattern.map((h, i) => (
                  <span
                    key={i}
                    className={cn(
                      "w-[3px] rounded-full transition-all",
                      i % 2 === 0 ? "bg-[#E99445]" : "bg-[#E99445]/35"
                    )}
                    style={{ height: `${Math.max(6, Math.round(h * 0.85))}px` }}
                  />
                ))}
              </div>

              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className="font-display text-[19px] sm:text-[22px] font-bold text-[#33312E] tabular-nums leading-none">
                  {activeStudents.length}
                </span>
                <span className="text-[10.5px] sm:text-[11px] text-[#77736C] truncate">
                  of {filteredStudents.length} total
                </span>
              </div>
            </Link>

            {/* KPI 2 — Pink Pulse Sparkline: Follow-ups & Sessions Today */}
            <Link
              href="/tasks"
              className="glass-card glass-card-interactive rounded-[18px] sm:rounded-[20px] p-3 sm:p-3.5 flex flex-col justify-between min-h-[108px] sm:min-h-[126px] min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] sm:text-[12px] font-semibold text-[#585651] truncate">
                  Follow-ups
                </span>
                <span className="h-6 w-6 rounded-full bg-[#C84979]/15 text-[#C84979] flex items-center justify-center shrink-0">
                  <Activity className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>

              <div className="my-1.5 sm:my-2 flex items-center justify-center h-7 sm:h-9" aria-hidden="true">
                <svg viewBox="0 0 120 34" className="w-full h-7 sm:h-8 overflow-visible">
                  <path
                    d="M4 22 L28 19 L46 25 L66 15 L84 24 L102 10 L116 20"
                    fill="none"
                    stroke="#C84979"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>

              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className="font-display text-[19px] sm:text-[22px] font-bold text-[#C84979] tabular-nums leading-none">
                  {followUpsTodayCount}
                </span>
                <span className="text-[10.5px] sm:text-[11px] text-[#77736C] truncate">
                  due today
                </span>
              </div>
            </Link>

            {/* KPI 3 — Green Circular Progress Ring: Monthly Revenue / Collections */}
            <Link
              href="/payments"
              className="glass-card glass-card-interactive rounded-[18px] sm:rounded-[20px] p-3 sm:p-3.5 flex flex-col justify-between min-h-[108px] sm:min-h-[126px] min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] sm:text-[12px] font-semibold text-[#585651] truncate">
                  Collections
                </span>
                <span className="h-6 w-6 rounded-full bg-[#59AD58]/15 text-[#3B8E3A] flex items-center justify-center shrink-0">
                  <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>

              <div className="my-1 sm:my-1.5 flex items-center justify-center">
                <CircularProgressRing
                  percent={isOwner ? paymentStats.monthlyPct : 0}
                  size={40}
                  strokeWidth={4}
                  color="#59AD58"
                  label={isOwner ? `${paymentStats.monthlyPct}%` : "—"}
                />
              </div>

              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className="font-display text-[18px] sm:text-[22px] font-bold text-[#3B8E3A] tabular-nums leading-none">
                  {isOwner ? formatCompactInr(paymentStats.monthlyCollected) : "Restricted"}
                </span>
                <span className="text-[10.5px] sm:text-[11px] text-[#77736C] truncate">this month</span>
              </div>
            </Link>

            {/* KPI 4 — Blue Meter Bars: Pending Tuition / Consultancy Dues */}
            <Link
              href="/payments"
              className="glass-card glass-card-interactive rounded-[18px] sm:rounded-[20px] p-3 sm:p-3.5 flex flex-col justify-between min-h-[108px] sm:min-h-[126px] min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] sm:text-[12px] font-semibold text-[#585651] truncate">
                  Pending Dues
                </span>
                <span className="h-6 w-6 rounded-full bg-[#2876C5]/15 text-[#2876C5] flex items-center justify-center shrink-0">
                  <CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>

              <div className="my-1.5 sm:my-2 flex items-center justify-between gap-1 h-7 sm:h-9 px-0.5" aria-hidden="true">
                {duesBarPattern.map((h, i) => (
                  <span
                    key={i}
                    className={cn(
                      "w-[3px] rounded-full transition-all",
                      i % 2 === 0 ? "bg-[#2876C5]" : "bg-[#2876C5]/35"
                    )}
                    style={{ height: `${Math.max(6, Math.round(h * 0.85))}px` }}
                  />
                ))}
              </div>

              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                <span className="font-display text-[18px] sm:text-[22px] font-bold text-[#2876C5] tabular-nums leading-none">
                  {isOwner ? formatCompactInr(paymentStats.outstanding) : "Restricted"}
                </span>
                <span className="text-[10.5px] sm:text-[11px] text-[#77736C] truncate">
                  {isOwner ? `${paymentStats.duesCount} dues` : "owner only"}
                </span>
              </div>
            </Link>
          </>
        )}
      </section>

      {/* Phone-only Quick Operations Strip */}
      <nav aria-label="Quick mobile actions" className="lg:hidden flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => setLeadModalOpen(true)}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-[#E99445] text-white px-3.5 py-2 text-[12px] font-semibold shadow-sm active:scale-[0.98] transition-transform cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>New Enquiry</span>
        </button>
        <Link
          href="/payments?new=1"
          className="shrink-0 glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12px] font-semibold text-[#33312E] active:scale-[0.98] transition-transform"
        >
          <IndianRupee className="h-3.5 w-3.5 text-[#3B8E3A]" aria-hidden="true" />
          <span>Record Fee</span>
        </Link>
        <button
          type="button"
          onClick={() => setAppointmentModalOpen(true)}
          className="shrink-0 glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12px] font-semibold text-[#33312E] active:scale-[0.98] transition-transform cursor-pointer"
        >
          <Calendar className="h-3.5 w-3.5 text-[#B45D14]" aria-hidden="true" />
          <span>Schedule</span>
        </button>
        <Link
          href="/documents"
          className="shrink-0 glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[12px] font-semibold text-[#33312E] active:scale-[0.98] transition-transform"
        >
          <FileText className="h-3.5 w-3.5 text-[#2876C5]" aria-hidden="true" />
          <span>Documents</span>
        </Link>
      </nav>

      {!loading && duplicateLeadCount > 0 && (
        <div className="glass-pill rounded-[16px] px-4 py-3 border border-[#E99445]/40 bg-[#E99445]/12 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-[#6B3E0E]">
              {duplicateLeadCount} possible duplicate{" "}
              {duplicateLeadCount === 1 ? "enquiry" : "enquiries"} detected
            </p>
            <p className="text-[11.5px] text-[#7D5728]">
              Matching phone number, email address, or full name — review and remove redundant entries.
            </p>
          </div>
          <Link
            href="/leads?tab=duplicates"
            className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#33312E] hover:bg-[#E99445] px-3.5 py-1.5 text-[12px] font-semibold text-white transition-colors"
          >
            <span>Review Duplicates</span>
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}

      {/* 3. Middle 12-Col Grid: Main Analytics AreaChart (7) + Live Activity Feed (5) */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left 7 Cols: Admissions & Revenue Analytics */}
        <div className="glass-panel xl:col-span-7 rounded-[22px] p-4 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
            <div>
              <h2 className="font-display text-[15.5px] font-bold text-[#33312E]">
                Admissions &amp; Revenue Analytics
              </h2>
              <p className="text-[11.5px] text-[#77736C] mt-0.5 tabular-nums">
                {chartSeries.showRevenueAxis
                  ? `Collected in range: ${formatCompactInr(chartSeries.rangeRevenue)} · ${chartSeries.rangeActivity} enquiries & apps`
                  : `Activity in range: ${chartSeries.rangeActivity} enquiries & applications`}
              </p>
            </div>

            <div className="glass-pill inline-flex max-w-full items-center rounded-full p-0.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: "7d", label: "7d", full: "7 days" },
                  { id: "30d", label: "30d", full: "30 days" },
                  { id: "90d", label: "90d", full: "90 days" },
                  { id: "12m", label: "12m", full: "12 months" },
                ] as { id: ChartRange; label: string; full: string }[]
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setChartRange(r.id)}
                  className={cn(
                    "px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0",
                    chartRange === r.id
                      ? "bg-[#E99445] text-white shadow-sm"
                      : "text-[#77736C] hover:text-[#33312E]"
                  )}
                >
                  <span className="sm:hidden">{r.label}</span>
                  <span className="hidden sm:inline">{r.full}</span>
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <PwSkeleton className="h-[205px] w-full rounded-[16px]" />
          ) : (
            <TodayEnquiriesChart
              data={chartSeries.points}
              showRevenueAxis={chartSeries.showRevenueAxis}
            />
          )}
        </div>

        {/* Right 5 Cols: Live CRM Activity */}
        <div className="glass-panel xl:col-span-5 rounded-[22px] p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-[15.5px] font-bold text-[#33312E]">
              Live CRM Activity
            </h2>
            <Link
              href="/leads"
              className="text-[11.5px] font-semibold text-[#B45D14] hover:text-[#E99445] inline-flex items-center gap-0.5"
            >
              <span>All leads</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {/* 2-Column Summary Strip (.glass-pill with green & orange vertical bars) */}
          <div className="glass-pill rounded-[16px] p-2.5 grid grid-cols-2 gap-3">
            <Link
              href="/leads?tab=uncontacted"
              className="flex items-center gap-2.5 px-1 hover:opacity-85 transition-opacity"
            >
              <span className="w-1 h-8 rounded-full bg-[#59AD58] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-display text-[17px] font-bold text-[#33312E] tabular-nums leading-none">
                  {newLeads.length}
                </p>
                <p className="text-[10.5px] text-[#77736C] mt-1 truncate">
                  Uncontacted leads
                </p>
              </div>
            </Link>

            <Link
              href="/leads"
              className="flex items-center gap-2.5 px-1 border-l border-[#8F8270]/20 hover:opacity-85 transition-opacity"
            >
              <span className="w-1 h-8 rounded-full bg-[#E99445] shrink-0" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-display text-[17px] font-bold text-[#33312E] tabular-nums leading-none">
                  {leadsThisMonth.length}
                </p>
                <p className="text-[10.5px] text-[#77736C] mt-1 truncate">
                  Enquiries this month
                </p>
              </div>
            </Link>
          </div>

          {/* Recent Enquiry Rows + Activity Log Snippets */}
          {loading ? (
            <div className="space-y-2">
              <PwSkeleton className="h-11 w-full rounded-[14px]" />
              <PwSkeleton className="h-11 w-full rounded-[14px]" />
              <PwSkeleton className="h-11 w-full rounded-[14px]" />
            </div>
          ) : liveActivity.primaryRows.length === 0 && liveActivity.subEvents.length === 0 ? (
            <LiquidCompactEmpty
              kind="leads"
              sentence="No recent enquiry or audit activity recorded yet."
              actionLabel="Add Enquiry"
              onAction={() => setLeadModalOpen(true)}
            />
          ) : (
            <div className="space-y-2">
              {liveActivity.primaryRows.map((row) => (
                <Link
                  key={row.id}
                  href={row.href}
                  className="glass-pill rounded-[14px] px-3 py-2 flex items-center justify-between gap-2.5 hover:bg-white/65 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="h-7 w-7 rounded-full bg-[#59AD58] text-white text-[10.5px] font-bold flex items-center justify-center shrink-0">
                      {row.initials}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold text-[#33312E] truncate">
                        {row.name}
                      </p>
                      <p className="text-[10.5px] text-[#77736C] truncate">
                        {row.subtitle}
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-[#59AD58]/16 text-[#256D24] text-[10.5px] font-semibold tabular-nums shrink-0">
                    {row.timeLabel}
                  </span>
                </Link>
              ))}

              {liveActivity.subEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-2 px-2 py-0.5 text-[11px]"
                >
                  <span className="flex items-center gap-2 text-[#585651] min-w-0">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#E99445] shrink-0" aria-hidden="true" />
                    <span className="truncate">{ev.text}</span>
                  </span>
                  <span className="text-[#8F8270] tabular-nums shrink-0">
                    {ev.timeLabel}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Bottom 3-Col Strip: Operations & Overview */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="font-display text-[14px] font-bold text-[#33312E]">
            Operations &amp; Overview
          </h2>
          <Link
            href="/reports"
            className="text-[11.5px] font-semibold text-[#77736C] hover:text-[#33312E] transition-colors"
          >
            See all
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Card 1: .glass-card + Green Ring */}
          <div className="glass-card glass-card-interactive rounded-[20px] p-4 flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-2">
              <div>
                <h3 className="font-display text-[13.5px] font-bold text-[#33312E]">
                  Application Pipeline
                </h3>
                <p className="text-[11.5px] text-[#77736C] mt-0.5 truncate">
                  {openApps.length} open · {offersCount} offers · {enrolledVisaCount} enrolled
                </p>
              </div>
              <Link
                href="/applications"
                className="glass-pill inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11.5px] font-semibold text-[#33312E] hover:bg-white/75 transition-colors"
              >
                <span>Manage pipeline</span>
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>

            <CircularProgressRing
              percent={appSuccessPct}
              size={50}
              strokeWidth={4.5}
              color="#59AD58"
              label={`${appSuccessPct}%`}
            />
          </div>

          {/* Card 2: .glass-card-orange Focal Spotlight */}
          <div className="glass-card-orange rounded-[20px] p-4 flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-2">
              <div>
                <h3 className="font-display text-[13.5px] font-bold text-white">
                  Upcoming Deadlines &amp; Follow-ups
                </h3>
                <p className="text-[11.5px] text-white/90 mt-0.5 truncate">
                  {dueSoonItems.length} due within 7 days
                  {dueSoonItems[0] ? ` · Next: ${dueSoonItems[0].person}` : ""}
                </p>
              </div>
              <Link
                href="/tasks"
                className="inline-flex items-center gap-1 rounded-full bg-[#FFF8EF]/92 hover:bg-white text-[#B45D14] px-3 py-1 text-[11.5px] font-semibold shadow-sm transition-colors"
              >
                <span>Review follow-ups</span>
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>

            <div className="h-12 w-12 rounded-[14px] bg-white/22 border border-white/35 flex flex-col items-center justify-center shrink-0">
              <span className="font-display text-[16px] font-bold text-white tabular-nums leading-none">
                {dueSoonItems.length}
              </span>
              <span className="text-[9.5px] font-medium text-white/90 mt-0.5">
                Due
              </span>
            </div>
          </div>

          {/* Card 3: .glass-card + Blue Metric Circle */}
          <div className="glass-card glass-card-interactive rounded-[20px] p-4 flex items-center justify-between gap-3">
            <div className="min-w-0 space-y-2">
              <div>
                <h3 className="font-display text-[13.5px] font-bold text-[#33312E]">
                  Recent Payments
                </h3>
                <p className="text-[11.5px] text-[#77736C] mt-0.5 truncate tabular-nums">
                  {!isOwner
                    ? "Owner access required"
                    : paymentStats.latestInvoice
                    ? `${personDisplayName(
                        paymentStats.latestInvoice.students,
                        null,
                        paymentStats.latestInvoice.invoice_ref
                      )} · ${formatInr(Number(paymentStats.latestInvoice.total_amount || 0))}`
                    : "No fee invoices recorded"}
                </p>
              </div>
              <Link
                href="/payments"
                className="glass-pill inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11.5px] font-semibold text-[#33312E] hover:bg-white/75 transition-colors"
              >
                <span>View ledger</span>
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>

            <div className="h-12 w-12 rounded-full bg-[#2876C5]/14 border border-[#2876C5]/28 flex flex-col items-center justify-center shrink-0 px-1">
              <span className="font-display text-[11.5px] font-bold text-[#2876C5] tabular-nums leading-none">
                {isOwner ? formatCompactInr(paymentStats.collectedToday) : "—"}
              </span>
              <span className="text-[9.5px] text-[#585651] mt-0.5">Today</span>
            </div>
          </div>
        </div>
      </section>

      {/* Dashboard-only AI Advisor (Powered by DuoKarma AI) */}
      <DashboardAiAdvisor />

      {/* Full Live Calendar, Upcoming Sessions & Follow-up Alerts inline on Phone & Tablet */}
      <InlineMobileSummaryPanel />

      {/* Modals preserved cleanly */}
      {searchOpen && (
        <GlobalSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
      )}

      {appointmentModalOpen && (
        <AppointmentFormModal
          open={appointmentModalOpen}
          onOpenChange={setAppointmentModalOpen}
          onCreated={() => {
            invalidateCachePrefix("today:")
            void loadTodayData({ forceRefresh: true })
          }}
        />
      )}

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
            <CountrySearchCombobox
              id="today-lead-destination"
              label="Preferred destination"
              value={leadForm.destination}
              onChange={(val) => setLeadForm((p) => ({ ...p, destination: val }))}
              placeholder="Search any country..."
            />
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
