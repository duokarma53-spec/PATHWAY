"use client"

import * as React from "react"
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid
} from "recharts"
import { createClient } from "@/lib/supabase/client"
import { format, subMonths } from "date-fns"

// ─────────────────────────────────────────────────────────────────────────────
// 1. DOMINANT LEAD & PIPELINE TRAJECTORY CHART (Liquid Glass Hero Chart)
// ─────────────────────────────────────────────────────────────────────────────
export function LeadTrendChart() {
  const [mounted, setMounted] = React.useState(false)
  const [trendData, setTrendData] = React.useState<{ month: string; leads: number; conversions: number }[]>([])
  const [totalLeadsCount, setTotalLeadsCount] = React.useState(0)
  const [peakMonth, setPeakMonth] = React.useState<{ month: string; leads: number } | null>(null)

  React.useEffect(() => {
    setMounted(true)
    const supabase = createClient()

    async function loadMonthlyTrends() {
      // Build past 6 calendar months
      const months: { [key: string]: { month: string; leads: number; conversions: number; rawDate: Date } } = {}
      for (let i = 5; i >= 0; i--) {
        const d = subMonths(new Date(), i)
        const key = format(d, "MMM yyyy")
        const label = format(d, "MMM")
        months[key] = { month: label, leads: 0, conversions: 0, rawDate: d }
      }

      try {
        const { data } = await supabase
          .from("leads")
          .select("created_at, status")

        let total = 0
        let maxLeads = 0
        let peak: { month: string; leads: number } | null = null

        if (data && data.length > 0) {
          data.forEach((row) => {
            if (!row.created_at) return
            total++
            const date = new Date(row.created_at)
            const key = format(date, "MMM yyyy")
            if (months[key]) {
              months[key].leads += 1
              if (["enrolled", "completed"].includes((row.status || "").toLowerCase())) {
                months[key].conversions += 1
              }
            }
          })

          Object.values(months).forEach((m) => {
            if (m.leads > maxLeads) {
              maxLeads = m.leads
              peak = { month: m.month, leads: m.leads }
            }
          })
        }

        setTotalLeadsCount(total)
        setPeakMonth(peak)
        setTrendData(
          Object.values(months).map(({ month, leads, conversions }) => ({
            month,
            leads,
            conversions,
          }))
        )
      } catch (err) {
        console.error("Error loading lead trends:", err)
      }
    }

    loadMonthlyTrends()

    // Supabase Realtime: update chart on any leads change
    const channel = supabase
      .channel("lead-trend-realtime-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "leads" },
        () => loadMonthlyTrends()
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  if (!mounted) {
    return <div className="h-[250px] w-full rounded-[8px] bg-[var(--ds-bg)] animate-pulse" />
  }

  return (
    <div className="relative w-full">
      {/* Floating Peak Callout Badge (Only shown when real leads exist) */}
      {totalLeadsCount > 0 && peakMonth && peakMonth.leads > 0 && (
        <div className="absolute right-[24%] top-1 z-10 hidden sm:flex flex-col items-center pointer-events-none animate-in fade-in duration-500">
          <div className="px-3 py-1.5 rounded-[8px] bg-white text-zinc-950 border border-[var(--ds-border)] flex items-center gap-2">
            <div className="h-2 w-2 rounded-[4px] bg-primary animate-pulse" />
            <span className="text-[11.5px] font-bold tabular-nums text-zinc-900">
              Peak: {peakMonth.month} ({peakMonth.leads} Inquiries)
            </span>
          </div>
          <div className="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[5px] border-t-white -mt-[1px]" />
        </div>
      )}

      {/* Empty State Overlay when no lead records exist */}
      {totalLeadsCount === 0 && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-4">
          <div className="liquid-glass-pill p-5 rounded-[8px] border border-[var(--ds-border)] text-center max-w-sm space-y-2">
            <div className="h-8 w-8 mx-auto rounded-[8px] bg-primary/15 border border-primary/30 flex items-center justify-center text-primary shadow-inner">
              <span className="text-base font-bold">↗</span>
            </div>
            <div>
              <p className="text-xs font-bold text-[var(--ds-text)]">No Inquiry Trajectory Yet</p>
              <p className="text-[11px] text-[var(--ds-text-secondary)] leading-relaxed mt-0.5">
                Real inquiry trajectory and enrolment conversions will chart automatically as prospective students are captured.
              </p>
            </div>
          </div>
        </div>
      )}

      <div className={`h-[250px] w-full transition-opacity duration-300 ${totalLeadsCount === 0 ? "opacity-25" : "opacity-100"}`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={trendData} margin={{ top: 24, right: 10, left: -24, bottom: 0 }}>
            <defs>
              {/* Rich warm amber-orange liquid gradient */}
              <linearGradient id="heroOrangeGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0F6B66" stopOpacity={0.65} />
                <stop offset="30%" stopColor="#0F6B66" stopOpacity={0.35} />
                <stop offset="70%" stopColor="#0F6B66" stopOpacity={0.12} />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity={0.0} />
              </linearGradient>

              {/* Secondary Emerald Flow */}
              <linearGradient id="heroEmeraldGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1E7A45" stopOpacity={0.35} />
                <stop offset="100%" stopColor="#1E7A45" stopOpacity={0.0} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#D5DBE1" />
            <XAxis dataKey="month" stroke="#4F5B66" fontSize={11} tickLine={false} axisLine={false} dy={8} />
            <YAxis stroke="#4F5B66" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />

            <Tooltip
              contentStyle={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #D5DBE1",
                borderRadius: "14px",
                boxShadow: "0 16px 36px rgba(0, 0, 0, 0.8)",
                color: "#1A1F24",
                fontSize: "12px",
                padding: "10px 14px",
              }}
              labelStyle={{ color: "#1A1F24", fontWeight: 700, marginBottom: "4px" }}
              itemStyle={{ padding: "2px 0" }}
            />

            <Area
              type="monotone"
              dataKey="leads"
              name="Inquiries"
              stroke="#0F6B66"
              strokeWidth={2.8}
              fillOpacity={1}
              fill="url(#heroOrangeGrad)"
              activeDot={{ r: 6, fill: "#0F6B66", stroke: "#FFFFFF", strokeWidth: 2.5 }}
            />
            <Area
              type="monotone"
              dataKey="conversions"
              name="Enrolled"
              stroke="#1E7A45"
              strokeWidth={2}
              fillOpacity={1}
              fill="url(#heroEmeraldGrad)"
              activeDot={{ r: 4, fill: "#1E7A45", stroke: "#FFFFFF", strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Scrubber Timeline Bar (Liquid Glass timeline matching Reference) */}
      <div className="pt-2 px-1">
        <div className="relative h-1.5 w-full bg-[var(--ds-bg)] rounded-[4px] overflow-hidden border border-[var(--ds-border)]">
          <div className={`absolute top-0 bottom-0 left-[35%] right-[20%] bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white rounded-[4px] ${totalLeadsCount === 0 ? "opacity-30" : "opacity-100"}`} />
        </div>
        <div className="flex items-center justify-between pt-2.5 text-[11px] text-[var(--ds-text-secondary)] font-medium">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-foreground">
              <span className="h-2 w-2 rounded-[4px] bg-primary" />
              Inquiries Pipeline
            </span>
            <span className="flex items-center gap-1.5 text-foreground">
              <span className="h-2 w-2 rounded-[4px] bg-emerald-400" />
              Confirmed Enrolments
            </span>
          </div>
          <span className="text-[10px] text-[var(--ds-text-secondary)] tabular-nums">
            {totalLeadsCount > 0 ? `${totalLeadsCount} Total Records` : "Live Sync Active"}
          </span>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. ENROLMENTS BAR CHART (100% Real Database Queries & Liquid Glass)
// ─────────────────────────────────────────────────────────────────────────────
export function EnrolmentsBarChart() {
  const [mounted, setMounted] = React.useState(false)
  const [barData, setBarData] = React.useState<{ month: string; value: number; isHighlight: boolean }[]>([])
  const [totalEnrolments, setTotalEnrolments] = React.useState(0)

  React.useEffect(() => {
    setMounted(true)
    const supabase = createClient()

    async function loadMonthlyEnrolments() {
      const months: { [key: string]: { month: string; value: number; isHighlight: boolean } } = {}
      for (let i = 5; i >= 0; i--) {
        const d = subMonths(new Date(), i)
        const key = format(d, "MMM yyyy")
        const label = format(d, "MMM")
        months[key] = { month: label, value: 0, isHighlight: false }
      }

      try {
        // Query enrolled leads or students
        const { data: leads } = await supabase
          .from("leads")
          .select("created_at, status")

        let total = 0
        let maxVal = 0
        let maxKey = ""

        if (leads && leads.length > 0) {
          leads.forEach((row) => {
            if (!row.created_at) return
            const status = (row.status || "").toLowerCase()
            if (["enrolled", "completed", "offer_accepted"].includes(status)) {
              total++
              const date = new Date(row.created_at)
              const key = format(date, "MMM yyyy")
              if (months[key]) {
                months[key].value += 1
              }
            }
          })

          Object.entries(months).forEach(([k, m]) => {
            if (m.value > maxVal) {
              maxVal = m.value
              maxKey = k
            }
          })
          if (maxKey && months[maxKey]) {
            months[maxKey].isHighlight = true
          }
        }

        setTotalEnrolments(total)
        setBarData(Object.values(months))
      } catch (err) {
        console.error("Error loading enrolments bar chart:", err)
      }
    }

    loadMonthlyEnrolments()

    const channel = supabase
      .channel("enrolments-bar-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "leads" },
        () => loadMonthlyEnrolments()
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  if (!mounted) {
    return <div className="h-[180px] w-full rounded-[8px] bg-[var(--ds-bg)] animate-pulse" />
  }

  return (
    <div className="w-full relative">
      {totalEnrolments === 0 && (
        <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
          <div className="liquid-glass-pill px-3 py-1.5 rounded-[8px] border border-[var(--ds-border)] text-[11px] text-[var(--ds-text-secondary)]">
            0 Confirmed Enrolments Logged
          </div>
        </div>
      )}

      <div className={`h-[160px] w-full transition-opacity duration-300 ${totalEnrolments === 0 ? "opacity-35" : "opacity-100"}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={barData} margin={{ top: 12, right: 0, left: -25, bottom: 0 }}>
            <defs>
              {/* Vibrant glowing emerald bar for active peak */}
              <linearGradient id="emeraldActiveBar" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1E7A45" />
                <stop offset="100%" stopColor="#1E7A45" />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#D5DBE1" />
            <XAxis dataKey="month" stroke="#4F5B66" fontSize={11} tickLine={false} axisLine={false} dy={6} />
            <YAxis stroke="#4F5B66" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />

            <Tooltip
              contentStyle={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #D5DBE1",
                borderRadius: "12px",
                color: "#1A1F24",
                fontSize: "12px",
                padding: "8px 12px",
              }}
              formatter={(val: any) => [`${val} Students`, "Enrolments"]}
            />

            <Bar
              dataKey="value"
              radius={[6, 6, 0, 0]}
              barSize={28}
            >
              {barData.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={entry.isHighlight && entry.value > 0 ? "url(#emeraldActiveBar)" : "#D5DBE1"}
                  stroke={entry.isHighlight && entry.value > 0 ? "#1E7A45" : "#D5DBE1"}
                  strokeWidth={entry.isHighlight && entry.value > 0 ? 1 : 0.5}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}


// ─────────────────────────────────────────────────────────────────────────────
// 3. Conversion Funnel (Preserved)
// ─────────────────────────────────────────────────────────────────────────────
export function ConversionFunnel() {
  const [stages, setStages] = React.useState([
    { label: "1. Website Inquiries", count: 0, percent: 0, color: "bg-primary" },
    { label: "2. Contacted", count: 0, percent: 0, color: "bg-amber-400" },
    { label: "3. 1-on-1 Counselling", count: 0, percent: 0, color: "bg-indigo-400" },
    { label: "4. Application Submitted", count: 0, percent: 0, color: "bg-blue-400" },
    { label: "5. University Offers", count: 0, percent: 0, color: "bg-teal-400" },
    { label: "6. Visa Processed", count: 0, percent: 0, color: "bg-violet-400" },
    { label: "7. Enrolled Students", count: 0, percent: 0, color: "bg-emerald-400" },
  ])
  const [totalLeads, setTotalLeads] = React.useState(0)
  const [loading, setLoading] = React.useState(true)

  React.useEffect(() => {
    const supabase = createClient()

    async function loadFunnelData() {
      try {
        const { data: leads, error } = await supabase
          .from("leads")
          .select("id, status")

        if (error || !leads) {
          setLoading(false)
          return
        }

        const total = leads.length
        setTotalLeads(total)

        const isContacted = (s: string) => !["new", "lost"].includes(s.toLowerCase())
        const isCounselling = (s: string) =>
          ["counselling", "in_counselling", "appointment", "application", "application_submitted", "offer", "offer_received", "visa", "visa_processing", "visa_approved", "enrolled", "completed"].includes(s.toLowerCase())
        const isApplication = (s: string) =>
          ["application", "application_submitted", "offer", "offer_received", "visa", "visa_processing", "visa_approved", "enrolled", "completed"].includes(s.toLowerCase())
        const isOffer = (s: string) =>
          ["offer", "offer_received", "visa", "visa_processing", "visa_approved", "enrolled", "completed"].includes(s.toLowerCase())
        const isVisa = (s: string) =>
          ["visa", "visa_processing", "visa_approved", "enrolled", "completed"].includes(s.toLowerCase())
        const isEnrolled = (s: string) =>
          ["enrolled", "completed"].includes(s.toLowerCase())

        const contactedCount = leads.filter((l) => isContacted(l.status || "")).length
        const counsellingCount = leads.filter((l) => isCounselling(l.status || "")).length
        const appCount = leads.filter((l) => isApplication(l.status || "")).length
        const offerCount = leads.filter((l) => isOffer(l.status || "")).length
        const visaCount = leads.filter((l) => isVisa(l.status || "")).length
        const enrolledCount = leads.filter((l) => isEnrolled(l.status || "")).length

        const calcPercent = (count: number) => (total > 0 ? Math.round((count / total) * 100) : 0)

        setStages([
          { label: "1. Website Inquiries", count: total, percent: total > 0 ? 100 : 0, color: "bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white" },
          { label: "2. Contacted", count: contactedCount, percent: calcPercent(contactedCount), color: "bg-gradient-to-r from-amber-500 to-amber-400" },
          { label: "3. 1-on-1 Counselling", count: counsellingCount, percent: calcPercent(counsellingCount), color: "bg-gradient-to-r from-violet-500 to-violet-400" },
          { label: "4. Application Submitted", count: appCount, percent: calcPercent(appCount), color: "bg-gradient-to-r from-blue-500 to-blue-400" },
          { label: "5. University Offers", count: offerCount, percent: calcPercent(offerCount), color: "bg-gradient-to-r from-teal-500 to-teal-400" },
          { label: "6. Visa Processed", count: visaCount, percent: calcPercent(visaCount), color: "bg-gradient-to-r from-purple-500 to-purple-400" },
          { label: "7. Enrolled Students", count: enrolledCount, percent: calcPercent(enrolledCount), color: "bg-gradient-to-r from-emerald-500 to-emerald-400" },
        ])
      } catch (err) {
        console.error("Funnel load error:", err)
      } finally {
        setLoading(false)
      }
    }

    loadFunnelData()

    const channel = supabase
      .channel("conversion-funnel-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "leads" },
        () => loadFunnelData()
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  return (
    <div className="space-y-3 pt-1">
      {stages.map((stage) => (
        <div key={stage.label} className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--ds-text)] text-[11.5px] truncate pr-2">{stage.label}</span>
            <span className="font-semibold text-[var(--ds-text-secondary)] shrink-0 text-right">
              <span className="text-[var(--ds-text)] tabular-nums">{stage.count}</span>{" "}
              <span className="text-[11px] opacity-80">({stage.percent}%)</span>
            </span>
          </div>
          <div className="h-1.5 rounded-[4px] bg-[var(--ds-bg)] overflow-hidden border border-[var(--ds-border)]">
            <div
              className={`h-full rounded-[4px] transition-all duration-700 ${stage.color}`}
              style={{ width: `${stage.percent}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
