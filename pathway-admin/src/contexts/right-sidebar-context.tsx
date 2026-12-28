"use client"

import * as React from "react"
import { createClient } from "@/lib/supabase/client"
import {
  getCachedAuthUser,
  getCachedQuery,
  setCachedQuery,
} from "@/lib/cache/crm-cache"

export interface SidebarAppointmentItem {
  id: string
  scheduledAt: string
  personName: string
  type: string
  status: string
}

export interface SidebarAlertItem {
  id: string
  title: string
  subtitle: string
  timestamp: string
  href: string
  kind: "task" | "payment" | "document"
}

export interface SidebarDateEventLink {
  label: string
  href: string
  tone: "green" | "orange" | "pink"
}

export interface SidebarDateEventSummary {
  greenCount: number
  orangeCount: number
  pinkCount: number
  summaryText: string
  events?: SidebarDateEventLink[]
}

export interface RightSidebarSummaryData {
  activeLeadsCount: number
  followUpsCount: number
  visasAppsCount: number
  upcomingItems: SidebarAppointmentItem[]
  alerts: SidebarAlertItem[]
  calendarByDate: Record<string, SidebarDateEventSummary>
}

interface RightSidebarContextValue {
  drawerOpen: boolean
  setDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>
  summaryOverride: RightSidebarSummaryData | null
  setSummaryOverride: React.Dispatch<React.SetStateAction<RightSidebarSummaryData | null>>
}

const RightSidebarContext = React.createContext<RightSidebarContextValue>({
  drawerOpen: false,
  setDrawerOpen: () => {},
  summaryOverride: null,
  setSummaryOverride: () => {},
})

export function RightSidebarProvider({ children }: { children: React.ReactNode }) {
  const [drawerOpen, setDrawerOpen] = React.useState(false)
  const [summaryOverride, setSummaryOverride] =
    React.useState<RightSidebarSummaryData | null>(null)

  return (
    <RightSidebarContext.Provider
      value={{ drawerOpen, setDrawerOpen, summaryOverride, setSummaryOverride }}
    >
      {children}
    </RightSidebarContext.Provider>
  )
}

export function useRightSidebar() {
  return React.useContext(RightSidebarContext)
}

function toIstDateKeySafe(value: Date | string | null | undefined): string {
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

function formatRelTime(iso: string): string {
  const ts = new Date(iso).getTime()
  if (Number.isNaN(ts)) return "Recent"
  const mins = Math.floor((Date.now() - ts) / 60_000)
  if (mins < 1) return "Just now"
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

export function useRightSidebarSummary(enabled: boolean) {
  const { summaryOverride } = useRightSidebar()
  const [fetched, setFetched] = React.useState<RightSidebarSummaryData | null>(null)

  React.useEffect(() => {
    if (!enabled || summaryOverride) return
    let cancelled = false

    async function loadSummary(force = false) {
      const todayKey = toIstDateKeySafe(new Date())
      const cacheKey = `sidebar:summary:v2:${todayKey}`
      if (!force) {
        const cached = getCachedQuery<RightSidebarSummaryData>(cacheKey, 60_000)
        if (cached) {
          if (!cancelled) setFetched(cached.data)
          if (!cached.isStale) return
        }
      }

      try {
        const supabase = createClient()
        const user = await getCachedAuthUser()
        if (!user?.id) return

        const [leadsRes, tasksRes, appsRes, apptsRes, docsRes, paymentsRes] =
          await Promise.all([
            supabase
              .from("leads")
              .select("id, status, full_name, next_followup_at, created_at")
              .limit(200),
            supabase
              .from("tasks")
              .select("id, title, due_date, status, lead_id, students(first_name, last_name), leads(full_name)")
              .neq("status", "completed")
              .neq("status", "cancelled")
              .order("due_date", { ascending: true })
              .limit(60),
            supabase
              .from("applications")
              .select("id, status, deadline, offer_date, application_ref, students(first_name, last_name), universities(name)")
              .limit(120),
            supabase
              .from("appointments")
              .select("id, scheduled_at, appointment_type, status, students(first_name, last_name), leads(full_name)")
              .gte("scheduled_at", `${todayKey}T00:00:00+05:30`)
              .order("scheduled_at", { ascending: true })
              .limit(20),
            supabase
              .from("documents")
              .select("id, file_name, status, student_id, created_at")
              .eq("pending_local_delete", false)
              .in("status", ["requested", "under_review", "rejected"])
              .order("created_at", { ascending: false })
              .limit(10),
            supabase
              .from("payments")
              .select("id, invoice_ref, total_amount, paid_amount, due_date, payment_date, status, created_at")
              .order("created_at", { ascending: false })
              .limit(50),
          ])

        const leads = leadsRes.data || []
        const tasks = tasksRes.data || []
        const apps = appsRes.data || []
        const appts = apptsRes.data || []
        const docs = docsRes.data || []
        const payments = paymentsRes.error ? [] : paymentsRes.data || []

        const activeLeadsCount = leads.filter(
          (l) => !["lost", "not_interested", "converted", "enrolled"].includes((l.status || "").toLowerCase())
        ).length
        const followUpsCount = tasks.length
        const visasAppsCount = apps.filter(
          (a) => !["rejected", "withdrawn", "visa_approved_enrolled"].includes((a.status || "").toLowerCase())
        ).length

        const upcomingItems: SidebarAppointmentItem[] = []
        for (const a of appts) {
          if (a.status !== "scheduled") continue
          const st = Array.isArray(a.students) ? a.students[0] : a.students
          const ld = Array.isArray(a.leads) ? a.leads[0] : a.leads
          const personName = st
            ? `${st.first_name || ""} ${st.last_name || ""}`.trim()
            : ld?.full_name || "Prospective Student"
          upcomingItems.push({
            id: a.id,
            scheduledAt: a.scheduled_at,
            personName,
            type: a.appointment_type || "Counselling",
            status: "Scheduled",
          })
          if (upcomingItems.length >= 2) break
        }
        if (upcomingItems.length < 2) {
          for (const app of apps) {
            if (!app.deadline) continue
            const st = Array.isArray(app.students) ? app.students[0] : app.students
            const uni = Array.isArray(app.universities) ? app.universities[0] : app.universities
            upcomingItems.push({
              id: `app-${app.id}`,
              scheduledAt: app.deadline,
              personName: st ? `${st.first_name || ""} ${st.last_name || ""}`.trim() : app.application_ref || "Application",
              type: uni?.name || "Application Deadline",
              status: "Deadline",
            })
            if (upcomingItems.length >= 2) break
          }
        }

        const alerts: SidebarAlertItem[] = []
        for (const t of tasks.slice(0, 2)) {
          const dKey = toIstDateKeySafe(t.due_date)
          const st = Array.isArray(t.students) ? t.students[0] : t.students
          const ld = Array.isArray(t.leads) ? t.leads[0] : t.leads
          const who = st
            ? `${st.first_name || ""} ${st.last_name || ""}`.trim()
            : ld?.full_name || "CRM Task"
          alerts.push({
            id: `t-${t.id}`,
            title: t.title,
            subtitle: `${who} · ${dKey && dKey < todayKey ? "Overdue" : "Follow-up"}`,
            timestamp: formatRelTime(t.due_date),
            href: "/tasks",
            kind: "task",
          })
        }
        if (alerts.length < 2) {
          for (const p of payments) {
            if (p.status !== "overdue" && p.status !== "pending") continue
            alerts.push({
              id: `p-${p.id}`,
              title: `Invoice ${p.invoice_ref}`,
              subtitle: `₹${Math.max(0, Number(p.total_amount || 0) - Number(p.paid_amount || 0)).toLocaleString("en-IN")} ${p.status}`,
              timestamp: formatRelTime(p.created_at),
              href: "/payments",
              kind: "payment",
            })
            if (alerts.length >= 2) break
          }
        }
        if (alerts.length < 2) {
          for (const d of docs) {
            alerts.push({
              id: `d-${d.id}`,
              title: d.file_name,
              subtitle: `Document ${d.status.replace(/_/g, " ")}`,
              timestamp: formatRelTime(d.created_at),
              href: `/students/${d.student_id}`,
              kind: "document",
            })
            if (alerts.length >= 2) break
          }
        }

        const calendarByDate: Record<string, SidebarDateEventSummary> = {}
        const bump = (
          key: string,
          color: "green" | "orange" | "pink",
          event?: SidebarDateEventLink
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
          if (event) {
            calendarByDate[key].events!.push(event)
          }
        }

        const taskLeadDateSet = new Set<string>()
        for (const t of tasks) {
          const k = toIstDateKeySafe(t.due_date)
          const tone = k && k < todayKey ? "pink" : "orange"
          if (t.lead_id && k) taskLeadDateSet.add(`${t.lead_id}:${k}`)
          bump(k, tone, {
            label: t.title || "Follow-up task",
            href: t.lead_id ? `/leads/${t.lead_id}` : "/tasks",
            tone,
          })
        }
        // Include leads with next_followup_at even if no task row exists yet
        for (const l of leads) {
          const rawNext = (l as { next_followup_at?: string | null }).next_followup_at
          if (!rawNext) continue
          const k = toIstDateKeySafe(rawNext)
          if (!k || taskLeadDateSet.has(`${l.id}:${k}`)) continue
          const tone = k < todayKey ? "pink" : "orange"
          bump(k, tone, {
            label: `Follow up: ${l.full_name || "Lead"}`,
            href: `/leads/${l.id}`,
            tone,
          })
        }
        for (const a of appts) {
          const k = toIstDateKeySafe(a.scheduled_at)
          const st = Array.isArray(a.students) ? a.students[0] : a.students
          const ld = Array.isArray(a.leads) ? a.leads[0] : a.leads
          const who = st
            ? `${st.first_name || ""} ${st.last_name || ""}`.trim()
            : ld?.full_name || "Session"
          if (a.status === "completed") {
            bump(k, "green", { label: `Session: ${who}`, href: "/appointments", tone: "green" })
          } else if (a.status === "scheduled") {
            bump(k, "orange", { label: `Session: ${who}`, href: "/appointments", tone: "orange" })
          }
        }
        for (const app of apps) {
          if (app.deadline) {
            bump(toIstDateKeySafe(app.deadline), "orange", {
              label: `Deadline: ${app.application_ref || "Application"}`,
              href: `/applications/${app.id}`,
              tone: "orange",
            })
          }
          if (app.offer_date) {
            bump(toIstDateKeySafe(app.offer_date), "green", {
              label: `Offer: ${app.application_ref || "Application"}`,
              href: `/applications/${app.id}`,
              tone: "green",
            })
          }
        }
        for (const p of payments) {
          if (p.status === "overdue") {
            bump(toIstDateKeySafe(p.due_date || p.created_at), "pink", {
              label: `Overdue: ${p.invoice_ref}`,
              href: "/payments",
              tone: "pink",
            })
          } else if (p.status === "paid") {
            bump(toIstDateKeySafe(p.payment_date || p.created_at), "green", {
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

        const payload: RightSidebarSummaryData = {
          activeLeadsCount,
          followUpsCount,
          visasAppsCount,
          upcomingItems,
          alerts,
          calendarByDate,
        }

        setCachedQuery(cacheKey, payload, user.id)
        if (!cancelled) setFetched(payload)
      } catch {
        // Non-fatal fallback
      }
    }

    void loadSummary()
    const onRefresh = () => {
      void loadSummary(true)
    }
    window.addEventListener("pathway_sidebar_refresh", onRefresh)
    return () => {
      cancelled = true
      window.removeEventListener("pathway_sidebar_refresh", onRefresh)
    }
  }, [enabled, summaryOverride])

  return summaryOverride || fetched
}
