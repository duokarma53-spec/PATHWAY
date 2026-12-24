"use client"

import * as React from "react"
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts"
import { TrendingUp, BarChart3 } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { format, subMonths } from "date-fns"
import { EmptyState } from "@/components/ui/empty-state"

export function LeadTrendChart() {
  const [mounted, setMounted] = React.useState(false)
  const [trendData, setTrendData] = React.useState<
    { month: string; leads: number; conversions: number }[]
  >([])
  const [totalLeadsCount, setTotalLeadsCount] = React.useState(0)

  React.useEffect(() => {
    setMounted(true)
    const supabase = createClient()

    async function loadMonthlyTrends() {
      const months: Record<string, { month: string; leads: number; conversions: number }> = {}
      for (let i = 5; i >= 0; i--) {
        const d = subMonths(new Date(), i)
        const key = format(d, "MMM yyyy")
        months[key] = { month: format(d, "MMM"), leads: 0, conversions: 0 }
      }

      try {
        const { data } = await supabase.from("leads").select("created_at, status")
        let total = 0
        if (data && data.length > 0) {
          data.forEach((row) => {
            if (!row.created_at) return
            total++
            const key = format(new Date(row.created_at), "MMM yyyy")
            if (months[key]) {
              months[key].leads += 1
              if (["enrolled", "completed", "converted"].includes((row.status || "").toLowerCase())) {
                months[key].conversions += 1
              }
            }
          })
        }
        setTotalLeadsCount(total)
        setTrendData(Object.values(months))
      } catch (err) {
        console.error("Error loading lead trends:", err)
      }
    }

    loadMonthlyTrends()

    const channel = supabase
      .channel("lead-trend-realtime-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "leads" }, () =>
        loadMonthlyTrends()
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  if (!mounted) {
    return <div className="h-[240px] w-full rounded-[8px] bg-[var(--ds-bg)]" />
  }

  if (totalLeadsCount === 0) {
    return (
      <EmptyState
        icon={TrendingUp}
        title="No inquiry trend data yet"
        description="Monthly inquiry volume and conversions will appear once leads are recorded."
      />
    )
  }

  return (
    <div className="w-full space-y-3">
      <div className="h-[240px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={trendData} margin={{ top: 12, right: 10, left: -24, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#D5DBE1" />
            <XAxis dataKey="month" stroke="#4F5B66" fontSize={12} tickLine={false} axisLine={false} dy={6} />
            <YAxis stroke="#4F5B66" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip
              contentStyle={{
                backgroundColor: "#FFFFFF",
                border: "1px solid #D5DBE1",
                borderRadius: "8px",
                color: "#1A1F24",
                fontSize: "12px",
                padding: "8px 12px",
              }}
            />
            <Area
              type="monotone"
              dataKey="leads"
              name="Inquiries"
              stroke="#0F6B66"
              strokeWidth={2}
              fill="#E7F2F1"
              activeDot={{ r: 5, fill: "#0F6B66", stroke: "#FFFFFF", strokeWidth: 2 }}
            />
            <Area
              type="monotone"
              dataKey="conversions"
              name="Converted"
              stroke="#1E7A45"
              strokeWidth={2}
              fill="#EAF5EE"
              activeDot={{ r: 4, fill: "#1E7A45", stroke: "#FFFFFF", strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="flex items-center justify-between text-[12px] text-[var(--ds-text-secondary)]">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5 text-[var(--ds-text)]">
            <span className="h-2.5 w-2.5 rounded-[4px] bg-[var(--ds-accent)]" />
            Inquiries
          </span>
          <span className="flex items-center gap-1.5 text-[var(--ds-text)]">
            <span className="h-2.5 w-2.5 rounded-[4px] bg-[var(--ds-success)]" />
            Converted
          </span>
        </div>
        <span className="tabular-nums">{totalLeadsCount} total leads</span>
      </div>
    </div>
  )
}

export function EnrolmentsBarChart() {
  const [mounted, setMounted] = React.useState(false)
  const [barData, setBarData] = React.useState<{ month: string; value: number; isHighlight: boolean }[]>([])
  const [totalEnrolments, setTotalEnrolments] = React.useState(0)

  React.useEffect(() => {
    setMounted(true)
    const supabase = createClient()

    async function loadMonthlyEnrolments() {
      const months: Record<string, { month: string; value: number; isHighlight: boolean }> = {}
      for (let i = 5; i >= 0; i--) {
        const d = subMonths(new Date(), i)
        months[format(d, "MMM yyyy")] = { month: format(d, "MMM"), value: 0, isHighlight: false }
      }

      try {
        const { data: leads } = await supabase.from("leads").select("created_at, status")
        let total = 0
        let maxVal = 0
        let maxKey = ""

        if (leads && leads.length > 0) {
          leads.forEach((row) => {
            if (!row.created_at) return
            const status = (row.status || "").toLowerCase()
            if (["enrolled", "completed", "converted", "offer_accepted"].includes(status)) {
              total++
              const key = format(new Date(row.created_at), "MMM yyyy")
              if (months[key]) months[key].value += 1
            }
          })

          Object.entries(months).forEach(([k, m]) => {
            if (m.value > maxVal) {
              maxVal = m.value
              maxKey = k
            }
          })
          if (maxKey && months[maxKey]) months[maxKey].isHighlight = true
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
      .on("postgres_changes", { event: "*", schema: "public", table: "leads" }, () =>
        loadMonthlyEnrolments()
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  if (!mounted) {
    return <div className="h-[180px] w-full rounded-[8px] bg-[var(--ds-bg)]" />
  }

  if (totalEnrolments === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No confirmed enrolments yet"
        description="Monthly enrolment counts appear here once leads convert and enrol."
      />
    )
  }

  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={barData} margin={{ top: 12, right: 0, left: -24, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#D5DBE1" />
          <XAxis dataKey="month" stroke="#4F5B66" fontSize={12} tickLine={false} axisLine={false} dy={6} />
          <YAxis stroke="#4F5B66" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip
            contentStyle={{
              backgroundColor: "#FFFFFF",
              border: "1px solid #D5DBE1",
              borderRadius: "8px",
              color: "#1A1F24",
              fontSize: "12px",
              padding: "8px 12px",
            }}
            formatter={(val: unknown) => [`${val} Students`, "Enrolments"]}
          />
          <Bar dataKey="value" radius={[4, 4, 0, 0]} barSize={28}>
            {barData.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={entry.isHighlight && entry.value > 0 ? "#1E7A45" : "#0F6B66"}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function ConversionFunnel() {
  const [stages, setStages] = React.useState([
    { label: "1. Website Inquiries", count: 0, percent: 0 },
    { label: "2. Contacted", count: 0, percent: 0 },
    { label: "3. Counselling", count: 0, percent: 0 },
    { label: "4. Application Started", count: 0, percent: 0 },
    { label: "5. Converted", count: 0, percent: 0 },
  ])

  React.useEffect(() => {
    const supabase = createClient()

    async function loadFunnelData() {
      const { data: leads, error } = await supabase.from("leads").select("id, status")
      if (error || !leads) return
      const total = leads.length
      const calcPercent = (count: number) => (total > 0 ? Math.round((count / total) * 100) : 0)

      const contactedCount = leads.filter((l) => !["new", "lost", "not_interested"].includes((l.status || "").toLowerCase())).length
      const counsellingCount = leads.filter((l) =>
        ["counselling_scheduled", "counselling_done", "counselling_completed", "interested", "application_started", "converted", "enrolled"].includes((l.status || "").toLowerCase())
      ).length
      const appCount = leads.filter((l) =>
        ["application_started", "converted", "enrolled"].includes((l.status || "").toLowerCase())
      ).length
      const convertedCount = leads.filter((l) =>
        ["converted", "enrolled"].includes((l.status || "").toLowerCase())
      ).length

      setStages([
        { label: "1. All Enquiries", count: total, percent: total > 0 ? 100 : 0 },
        { label: "2. Contacted", count: contactedCount, percent: calcPercent(contactedCount) },
        { label: "3. Counselling", count: counsellingCount, percent: calcPercent(counsellingCount) },
        { label: "4. Application Started", count: appCount, percent: calcPercent(appCount) },
        { label: "5. Converted", count: convertedCount, percent: calcPercent(convertedCount) },
      ])
    }

    loadFunnelData()

    const channel = supabase
      .channel("conversion-funnel-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "leads" }, () => loadFunnelData())
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  return (
    <div className="space-y-3">
      {stages.map((stage) => (
        <div key={stage.label} className="space-y-1">
          <div className="flex items-center justify-between text-[12px]">
            <span className="font-medium text-[var(--ds-text)] truncate pr-2">{stage.label}</span>
            <span className="text-[var(--ds-text-secondary)] shrink-0 tabular-nums">
              <strong className="text-[var(--ds-text)]">{stage.count}</strong> ({stage.percent}%)
            </span>
          </div>
          <div className="h-2 rounded-[4px] bg-[var(--ds-bg)] overflow-hidden border border-[var(--ds-border)]">
            <div
              className="h-full rounded-[4px] bg-[var(--ds-accent)]"
              style={{ width: `${stage.percent}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
