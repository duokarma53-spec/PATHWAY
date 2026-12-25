"use client"

import * as React from "react"
import Link from "next/link"
import { formatDistanceToNow } from "date-fns"
import {
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  FileWarning,
  Inbox,
  AlertCircle,
  Loader2,
} from "lucide-react"
import { toast } from "sonner"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/ui/empty-state"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { recalculateStudentDocumentProgress } from "@/lib/local-vault/documents-service"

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

function formatAge(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  try {
    return formatDistanceToNow(d, { addSuffix: true })
  } catch {
    return "—"
  }
}

interface TodayTaskItem {
  id: string
  title: string
  dueDate: string
  dueKey: string
  isOverdue: boolean
  category: string
  entityName: string
  href: string
  assignedTo: string | null
}

interface TodayAppointmentItem {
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

interface TodayEnquiryItem {
  id: string
  name: string
  destination: string
  course: string
  createdAt: string
  ageLabel: string
  assignedTo: string | null
  href: string
}

interface TodayDocOrPaymentItem {
  kind: "document" | "payment"
  id: string
  title: string
  subtitle: string
  statusLabel: string
  statusVariant: "warning" | "destructive" | "secondary"
  canQuickAction: boolean
  studentId: string | null
  counsellorId: string | null
  totalAmount?: number
  href: string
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

const DOC_STATUS_LABELS: Record<string, string> = {
  requested: "Requested",
  under_review: "Needs review",
  rejected: "Rejected",
}

export function DashboardClientView() {
  const [loading, setLoading] = React.useState(true)
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)
  const [userId, setUserId] = React.useState<string | null>(null)
  const [isOwner, setIsOwner] = React.useState(true)
  const [scope, setScope] = React.useState<"mine" | "all">("all")
  const [todayLabel, setTodayLabel] = React.useState("")
  const [busyKey, setBusyKey] = React.useState<string | null>(null)

  const [tasks, setTasks] = React.useState<TodayTaskItem[]>([])
  const [appointments, setAppointments] = React.useState<TodayAppointmentItem[]>([])
  const [enquiries, setEnquiries] = React.useState<TodayEnquiryItem[]>([])
  const [pendingDocsAndPayments, setPendingDocsAndPayments] = React.useState<TodayDocOrPaymentItem[]>([])

  const loadTodayData = React.useCallback(async () => {
    setErrorMsg(null)
    const supabase = createClient()
    const todayKey = toIstDateKey(new Date())
    setTodayLabel(formatIstDate(new Date()))

    try {
      const { data: userData } = await supabase.auth.getUser()
      const currentUid = userData?.user?.id || null
      setUserId(currentUid)

      if (currentUid) {
        const { data: profileRow } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", currentUid)
          .maybeSingle()
        const roleLower = (profileRow?.role || "").toLowerCase()
        const ownerCheck = roleLower === "super admin" || roleLower === "admin" || roleLower === "owner" || !roleLower
        setIsOwner(ownerCheck)
        if (!ownerCheck) setScope("mine")
      }

      const [tasksRes, apptsRes, leadsRes, docsRes, paymentsRes] = await Promise.all([
        supabase
          .from("tasks")
          .select("id, title, due_date, status, category, assigned_to, student_id, lead_id, students(first_name, last_name), leads(full_name)")
          .neq("status", "completed")
          .order("due_date", { ascending: true }),
        supabase
          .from("appointments")
          .select("id, scheduled_at, appointment_type, mode, status, notes, counsellor_id, student_id, lead_id, profiles(full_name), students(first_name, last_name), leads(full_name)")
          .neq("status", "cancelled")
          .order("scheduled_at", { ascending: true }),
        supabase
          .from("leads")
          .select("id, full_name, destination, course, created_at, assigned_counsellor, status")
          .eq("status", "new")
          .order("created_at", { ascending: false }),
        supabase
          .from("documents")
          .select("id, file_name, category, status, student_id, created_at, students(first_name, last_name, assigned_counsellor)")
          .eq("pending_local_delete", false)
          .in("status", ["requested", "under_review", "rejected"])
          .order("created_at", { ascending: false }),
        supabase
          .from("payments")
          .select("id, invoice_ref, service_description, total_amount, paid_amount, status, student_id, students(first_name, last_name, assigned_counsellor)")
          .in("status", ["pending", "partial", "overdue"])
          .order("created_at", { ascending: false }),
      ])

      const firstError =
        tasksRes.error || apptsRes.error || leadsRes.error || docsRes.error || paymentsRes.error
      if (firstError) {
        setErrorMsg(firstError.message)
      }

      // 1. Overdue and today's follow-ups and tasks
      const mappedTasks: TodayTaskItem[] = []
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
          category: TASK_CATEGORY_LABELS[t.category] || "Task",
          entityName,
          href: t.student_id ? `/students/${t.student_id}` : t.lead_id ? `/leads/${t.lead_id}` : "/tasks",
          assignedTo: t.assigned_to || null,
        })
      }
      setTasks(mappedTasks)

      // 2. Today's appointments
      const mappedAppts: TodayAppointmentItem[] = []
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      for (const a of (apptsRes.data || []) as any[]) {
        if (!a.scheduled_at) continue
        const aptKey = toIstDateKey(a.scheduled_at)
        if (aptKey !== todayKey) continue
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
          href: a.student_id ? `/students/${a.student_id}` : a.lead_id ? `/leads/${a.lead_id}` : "/appointments",
        })
      }
      setAppointments(mappedAppts)

      // 3. New uncontacted enquiries
      const mappedLeads: TodayEnquiryItem[] = (leadsRes.data || []).map((l) => ({
        id: l.id,
        name: l.full_name || "Prospective Student",
        destination: l.destination || "Destination TBD",
        course: l.course || "Course TBD",
        createdAt: l.created_at,
        ageLabel: formatAge(l.created_at),
        assignedTo: l.assigned_counsellor || null,
        href: `/leads/${l.id}`,
      }))
      setEnquiries(mappedLeads)

      // 4. Pending documents and payments due
      const combined: TodayDocOrPaymentItem[] = []
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      for (const d of (docsRes.data || []) as any[]) {
        const studentName = d.students
          ? `${d.students.first_name || ""} ${d.students.last_name || ""}`.trim()
          : "Student"
        combined.push({
          kind: "document",
          id: d.id,
          title: d.file_name || d.category || "Document",
          subtitle: `${studentName} • Document`,
          statusLabel: DOC_STATUS_LABELS[d.status] || "Pending",
          statusVariant: d.status === "rejected" ? "destructive" : "warning",
          canQuickAction: d.status === "under_review",
          studentId: d.student_id || null,
          counsellorId: d.students?.assigned_counsellor || null,
          href: d.student_id ? `/students/${d.student_id}` : "/students?tab=pending-documents",
        })
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      for (const p of (paymentsRes.data || []) as any[]) {
        const total = Number(p.total_amount || 0)
        const paid = Number(p.paid_amount || 0)
        const remaining = Math.max(0, total - paid)
        const studentName = p.students
          ? `${p.students.first_name || ""} ${p.students.last_name || ""}`.trim()
          : "Unlinked student"
        combined.push({
          kind: "payment",
          id: p.id,
          title: p.service_description || p.invoice_ref || "Consultancy Fee",
          subtitle: `${studentName} • ₹${remaining.toLocaleString("en-IN")} due`,
          statusLabel: p.status === "overdue" ? "Overdue" : p.status === "partial" ? "Partial" : "Due",
          statusVariant: p.status === "overdue" ? "destructive" : "warning",
          canQuickAction: true,
          studentId: p.student_id || null,
          counsellorId: p.students?.assigned_counsellor || null,
          totalAmount: total,
          href: "/payments",
        })
      }
      setPendingDocsAndPayments(combined)
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load today's work")
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    loadTodayData()
  }, [loadTodayData])

  const effectiveScope = isOwner ? scope : "mine"

  const visibleTasks = React.useMemo(
    () =>
      effectiveScope === "all" || !userId
        ? tasks
        : tasks.filter((t) => t.assignedTo === userId),
    [tasks, effectiveScope, userId]
  )

  const visibleAppointments = React.useMemo(
    () =>
      effectiveScope === "all" || !userId
        ? appointments
        : appointments.filter((a) => a.counsellorId === userId),
    [appointments, effectiveScope, userId]
  )

  const visibleEnquiries = React.useMemo(
    () =>
      effectiveScope === "all" || !userId
        ? enquiries
        : enquiries.filter((e) => e.assignedTo === userId),
    [enquiries, effectiveScope, userId]
  )

  const visibleDocsPayments = React.useMemo(
    () =>
      effectiveScope === "all" || !userId
        ? pendingDocsAndPayments
        : pendingDocsAndPayments.filter((item) => item.counsellorId === userId),
    [pendingDocsAndPayments, effectiveScope, userId]
  )

  const handleCompleteTask = async (taskId: string) => {
    setBusyKey(`task:${taskId}`)
    const supabase = createClient()
    const { error } = await supabase
      .from("tasks")
      .update({ status: "completed", updated_at: new Date().toISOString() })
      .eq("id", taskId)
    setBusyKey(null)
    if (error) {
      toast.error("Failed to complete task: " + error.message)
      return
    }
    setTasks((prev) => prev.filter((t) => t.id !== taskId))
    toast.success("Task marked as completed")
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
      toast.error("Failed to update appointment: " + error.message)
      return
    }
    setAppointments((prev) =>
      prev.map((a) => (a.id === aptId ? { ...a, status: "completed" } : a))
    )
    toast.success("Appointment marked completed")
  }

  const handleMarkContacted = async (leadId: string) => {
    setBusyKey(`lead:${leadId}`)
    const supabase = createClient()
    const now = new Date().toISOString()
    const { error } = await supabase
      .from("leads")
      .update({ status: "contacted", last_contacted_at: now, updated_at: now })
      .eq("id", leadId)
    setBusyKey(null)
    if (error) {
      toast.error("Failed to update enquiry: " + error.message)
      return
    }
    setEnquiries((prev) => prev.filter((l) => l.id !== leadId))
    toast.success("Enquiry marked as contacted")
  }

  const handleApproveDoc = async (doc: TodayDocOrPaymentItem) => {
    setBusyKey(`doc:${doc.id}`)
    const supabase = createClient()
    const { error } = await supabase
      .from("documents")
      .update({ status: "approved", updated_at: new Date().toISOString() })
      .eq("id", doc.id)
    if (error) {
      setBusyKey(null)
      toast.error("Failed to approve document: " + error.message)
      return
    }
    if (doc.studentId) {
      await recalculateStudentDocumentProgress(doc.studentId)
    }
    setBusyKey(null)
    setPendingDocsAndPayments((prev) => prev.filter((item) => !(item.kind === "document" && item.id === doc.id)))
    toast.success("Document approved")
  }

  const handleMarkPaid = async (pay: TodayDocOrPaymentItem) => {
    setBusyKey(`pay:${pay.id}`)
    const supabase = createClient()
    const todayIso = toIstDateKey(new Date())
    const { error } = await supabase
      .from("payments")
      .update({
        status: "paid",
        paid_amount: pay.totalAmount ?? 0,
        payment_date: todayIso,
        updated_at: new Date().toISOString(),
      })
      .eq("id", pay.id)
    setBusyKey(null)
    if (error) {
      toast.error("Failed to mark payment paid: " + error.message)
      return
    }
    setPendingDocsAndPayments((prev) => prev.filter((item) => !(item.kind === "payment" && item.id === pay.id)))
    toast.success("Payment marked as paid")
  }

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-12 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-bold text-[var(--ds-text)]">Today</h1>
          <p className="text-[14px] text-[var(--ds-text-secondary)] mt-0.5 tabular-nums">
            {todayLabel || "India Standard Time"}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {isOwner && (
            <Tabs
              value={scope}
              onValueChange={(val) => setScope(val as "mine" | "all")}
              className="w-auto"
            >
              <TabsList>
                <TabsTrigger value="mine">My work</TabsTrigger>
                <TabsTrigger value="all">All team</TabsTrigger>
              </TabsList>
            </Tabs>
          )}
          <Button variant="outline" size="sm" asChild>
            <Link href="/reports">View Reports</Link>
          </Button>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-[8px] border border-[var(--ds-danger)] bg-[var(--ds-danger-subtle)] px-4 py-3 text-[14px] text-[var(--ds-danger)]"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="truncate">{errorMsg}</span>
          </div>
          <Button variant="outline" size="sm" onClick={loadTodayData}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((idx) => (
            <Card key={idx}>
              <CardHeader className="border-b border-[var(--ds-border)] py-3 px-4">
                <div className="h-5 w-48 rounded-[4px] bg-[var(--ds-bg)]" />
              </CardHeader>
              <CardContent className="p-6 flex items-center justify-center text-[14px] text-[var(--ds-text-secondary)]">
                <Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading...
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* 1. Overdue and today's follow-ups and tasks */}
          <Card>
            <CardHeader className="border-b border-[var(--ds-border)] py-3 px-4 flex flex-row items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <CardTitle className="text-[16px]">Follow-ups &amp; Tasks</CardTitle>
                <Badge variant="secondary">{visibleTasks.length}</Badge>
              </div>
              <Link
                href="/tasks"
                className="text-[12px] font-medium text-[var(--ds-accent)] hover:underline shrink-0"
              >
                All tasks
              </Link>
            </CardHeader>
            <CardContent className="p-0">
              {visibleTasks.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon={CheckCircle2}
                    title="No tasks due today"
                    description="You have no overdue or today follow-ups remaining."
                  />
                </div>
              ) : (
                <ul className="divide-y divide-[var(--ds-border)]">
                  {visibleTasks.map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--ds-bg)] transition-colors"
                    >
                      <Link href={t.href} className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[14px] font-medium text-[var(--ds-text)] truncate">
                            {t.title}
                          </span>
                          <Badge variant={t.isOverdue ? "destructive" : "warning"}>
                            {t.isOverdue ? "Overdue" : "Today"}
                          </Badge>
                        </div>
                        <p className="text-[12px] text-[var(--ds-text-secondary)] mt-0.5 truncate tabular-nums">
                          {t.entityName} • {t.category} • {formatIstDate(t.dueDate)}
                        </p>
                      </Link>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busyKey === `task:${t.id}`}
                        onClick={() => handleCompleteTask(t.id)}
                        className="shrink-0"
                      >
                        {busyKey === `task:${t.id}` ? "Saving..." : "Mark done"}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* 2. Today's appointments */}
          <Card>
            <CardHeader className="border-b border-[var(--ds-border)] py-3 px-4 flex flex-row items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <CardTitle className="text-[16px]">Today&apos;s Appointments</CardTitle>
                <Badge variant="secondary">{visibleAppointments.length}</Badge>
              </div>
              <Link
                href="/appointments"
                className="text-[12px] font-medium text-[var(--ds-accent)] hover:underline shrink-0"
              >
                Calendar
              </Link>
            </CardHeader>
            <CardContent className="p-0">
              {visibleAppointments.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon={Calendar}
                    title="No appointments today"
                    description="No counselling sessions are scheduled for today."
                  />
                </div>
              ) : (
                <ul className="divide-y divide-[var(--ds-border)]">
                  {visibleAppointments.map((a) => (
                    <li
                      key={a.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--ds-bg)] transition-colors"
                    >
                      <Link href={a.href} className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[14px] font-semibold text-[var(--ds-text)] tabular-nums shrink-0">
                            {a.timeLabel}
                          </span>
                          <span className="text-[14px] font-medium text-[var(--ds-text)] truncate">
                            {a.studentName}
                          </span>
                        </div>
                        <p className="text-[12px] text-[var(--ds-text-secondary)] mt-0.5 truncate">
                          {a.counsellorName} • {a.mode}
                        </p>
                      </Link>
                      {a.status === "completed" ? (
                        <Badge variant="success">Completed</Badge>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busyKey === `apt:${a.id}`}
                          onClick={() => handleCompleteAppointment(a.id)}
                          className="shrink-0"
                        >
                          {busyKey === `apt:${a.id}` ? "Saving..." : "Complete"}
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* 3. New uncontacted enquiries */}
          <Card>
            <CardHeader className="border-b border-[var(--ds-border)] py-3 px-4 flex flex-row items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <CardTitle className="text-[16px]">New Uncontacted Enquiries</CardTitle>
                <Badge variant="secondary">{visibleEnquiries.length}</Badge>
              </div>
              <Link
                href="/leads?tab=uncontacted"
                className="text-[12px] font-medium text-[var(--ds-accent)] hover:underline shrink-0"
              >
                All uncontacted
              </Link>
            </CardHeader>
            <CardContent className="p-0">
              {visibleEnquiries.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon={Inbox}
                    title="No uncontacted enquiries"
                    description="All incoming website enquiries and leads have been contacted."
                  />
                </div>
              ) : (
                <ul className="divide-y divide-[var(--ds-border)]">
                  {visibleEnquiries.map((lead) => (
                    <li
                      key={lead.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--ds-bg)] transition-colors"
                    >
                      <Link href={lead.href} className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[14px] font-medium text-[var(--ds-text)] truncate">
                            {lead.name}
                          </span>
                          <Badge variant="warning" className="gap-1">
                            <Clock className="h-3 w-3" />
                            {lead.ageLabel}
                          </Badge>
                        </div>
                        <p className="text-[12px] text-[var(--ds-text-secondary)] mt-0.5 truncate">
                          {lead.destination} • {lead.course}
                        </p>
                      </Link>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busyKey === `lead:${lead.id}`}
                        onClick={() => handleMarkContacted(lead.id)}
                        className="shrink-0"
                      >
                        {busyKey === `lead:${lead.id}` ? "Saving..." : "Mark contacted"}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {/* 4. Pending documents and payments due */}
          <Card>
            <CardHeader className="border-b border-[var(--ds-border)] py-3 px-4 flex flex-row items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <CardTitle className="text-[16px]">Pending Documents &amp; Payments Due</CardTitle>
                <Badge variant="secondary">{visibleDocsPayments.length}</Badge>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <Link
                  href="/students?tab=pending-documents"
                  className="text-[12px] font-medium text-[var(--ds-accent)] hover:underline"
                >
                  Docs
                </Link>
                <Link
                  href="/payments"
                  className="text-[12px] font-medium text-[var(--ds-accent)] hover:underline"
                >
                  Payments
                </Link>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {visibleDocsPayments.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon={FileWarning}
                    title="No pending documents or payments"
                    description="All student documents are verified and no payments are outstanding."
                  />
                </div>
              ) : (
                <ul className="divide-y divide-[var(--ds-border)]">
                  {visibleDocsPayments.map((item) => (
                    <li
                      key={`${item.kind}-${item.id}`}
                      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-[var(--ds-bg)] transition-colors"
                    >
                      <Link href={item.href} className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          {item.kind === "payment" ? (
                            <CreditCard className="h-3.5 w-3.5 text-[var(--ds-warning)] shrink-0" />
                          ) : (
                            <FileWarning className="h-3.5 w-3.5 text-[var(--ds-accent)] shrink-0" />
                          )}
                          <span className="text-[14px] font-medium text-[var(--ds-text)] truncate">
                            {item.title}
                          </span>
                          <Badge variant={item.statusVariant}>{item.statusLabel}</Badge>
                        </div>
                        <p className="text-[12px] text-[var(--ds-text-secondary)] mt-0.5 truncate tabular-nums">
                          {item.subtitle}
                        </p>
                      </Link>
                      {item.kind === "payment" ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busyKey === `pay:${item.id}`}
                          onClick={() => handleMarkPaid(item)}
                          className="shrink-0"
                        >
                          {busyKey === `pay:${item.id}` ? "Saving..." : "Mark paid"}
                        </Button>
                      ) : item.canQuickAction ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busyKey === `doc:${item.id}`}
                          onClick={() => handleApproveDoc(item)}
                          className="shrink-0"
                        >
                          {busyKey === `doc:${item.id}` ? "Saving..." : "Approve"}
                        </Button>
                      ) : (
                        <Button variant="outline" size="sm" asChild className="shrink-0">
                          <Link href={item.href}>Open</Link>
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
