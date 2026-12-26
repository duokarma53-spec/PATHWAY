"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import {
  Award,
  CheckCircle2,
  Download,
  IndianRupee,
  TrendingUp,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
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
  PwSelect,
  PwStatCard,
  PwStatCardSkeleton,
  PwTableSkeleton,
  pwToast,
} from "@/components/design-system"

const ReportsAnalyticsCharts = dynamic(
  () => import("./reports-charts").then((m) => m.ReportsAnalyticsCharts),
  {
    ssr: false,
    loading: () => <PwTableSkeleton rows={5} columns={4} />,
  }
)

type DatePreset =
  | "All Time"
  | "Today"
  | "This Week"
  | "This Month"
  | "This Quarter"
  | "This Year"
  | "Custom"

function getRangeBounds(
  preset: DatePreset,
  customStart: string,
  customEnd: string
): { start: Date | null; end: Date | null } {
  const now = new Date()
  if (preset === "Custom") {
    const start = customStart ? new Date(`${customStart}T00:00:00+05:30`) : null
    const end = customEnd ? new Date(`${customEnd}T23:59:59+05:30`) : null
    return { start, end }
  }
  if (preset === "Today") {
    const s = new Date(now)
    s.setHours(0, 0, 0, 0)
    return { start: s, end: null }
  }
  if (preset === "This Week") {
    const s = new Date(now)
    s.setDate(s.getDate() - 7)
    return { start: s, end: null }
  }
  if (preset === "This Month") {
    return { start: new Date(now.getFullYear(), now.getMonth(), 1), end: null }
  }
  if (preset === "This Quarter") {
    const qMonth = Math.floor(now.getMonth() / 3) * 3
    return { start: new Date(now.getFullYear(), qMonth, 1), end: null }
  }
  if (preset === "This Year") {
    return { start: new Date(now.getFullYear(), 0, 1), end: null }
  }
  return { start: null, end: null }
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

export function ReportsClientView() {
  const [dateRange, setDateRange] = React.useState<DatePreset>("All Time")
  const [customStart, setCustomStart] = React.useState("")
  const [customEnd, setCustomEnd] = React.useState("")
  const [mounted, setMounted] = React.useState(false)
  const [loading, setLoading] = React.useState(true)
  const [fetchError, setFetchError] = React.useState<string | null>(null)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [leads, setLeads] = React.useState<any[]>([])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [applications, setApplications] = React.useState<any[]>([])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [payments, setPayments] = React.useState<any[]>([])

  const fetchReportsData = React.useCallback(async (force = false) => {
    setFetchError(null)
    try {
      const user = await getCachedAuthUser()
      if (!force) {
        const cached = getCachedQuery<{
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          leads: any[]
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          applications: any[]
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          payments: any[]
        }>("reports:summary")
        if (cached) {
          setLeads(cached.data.leads)
          setApplications(cached.data.applications)
          setPayments(cached.data.payments)
          setLoading(false)
          if (!cached.isStale) return
        }
      }

      const supabase = createClient()
      const [leadsRes, appsRes, payRes] = await Promise.all([
        supabase.from("leads").select("id, status, created_at, profiles(full_name)"),
        supabase.from("applications").select("id, status, created_at"),
        supabase.from("payments").select("total_amount, paid_amount, payment_date, created_at"),
      ])

      const firstErr = leadsRes.error || appsRes.error || payRes.error
      if (firstErr) {
        setFetchError(firstErr.message)
        return
      }
      const nextLeads = leadsRes.data || []
      const nextApps = appsRes.data || []
      const nextPays = payRes.data || []
      setLeads(nextLeads)
      setApplications(nextApps)
      setPayments(nextPays)
      if (user?.id) {
        setCachedQuery(
          "reports:summary",
          { leads: nextLeads, applications: nextApps, payments: nextPays },
          user.id
        )
      }
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : "Failed to load report analytics")
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    setMounted(true)
    fetchReportsData()

    const refresh = () => {
      invalidateCachePrefix("reports:")
      fetchReportsData(true)
    }

    const supabase = createClient()
    const channel = supabase
      .channel("reports-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "leads" }, refresh)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "applications" },
        refresh
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, refresh)
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchReportsData])

  const metrics = React.useMemo(() => {
    const { start, end } = getRangeBounds(dateRange, customStart, customEnd)
    const inRange = (dateStr?: string | null) => {
      if (!start && !end) return true
      if (!dateStr) return false
      const d = new Date(dateStr)
      if (Number.isNaN(d.getTime())) return false
      if (start && d < start) return false
      if (end && d > end) return false
      return true
    }

    const filteredLeads = leads.filter((l) => inRange(l.created_at))
    const filteredApps = applications.filter((a) => inRange(a.created_at))
    const filteredPayments = payments.filter((p) => inRange(p.payment_date || p.created_at))

    const isConverted = (status?: string | null) => {
      const s = (status || "").toLowerCase()
      return s === "enrolled" || s === "converted" || s === "converted to student" || s === "completed"
    }

    const convertedLeads = filteredLeads.filter((l) => isConverted(l.status)).length
    const conversionRate =
      filteredLeads.length > 0 ? (convertedLeads / filteredLeads.length) * 100 : 0

    let offers = 0
    let submitted = 0
    let visaCompleted = 0
    let visaTotal = 0

    filteredApps.forEach((app) => {
      const status = app.status || ""
      if (
        [
          "conditional_offer_received",
          "unconditional_offer_received",
          "deposit_pending",
          "fee_deposit_paid",
          "cas_i20_issued",
          "visa_applied",
          "visa_approved_enrolled",
        ].includes(status)
      ) {
        offers++
      }
      if (
        [
          "application_submitted",
          "under_university_review",
          "conditional_offer_received",
          "unconditional_offer_received",
          "deposit_pending",
          "fee_deposit_paid",
          "cas_i20_issued",
          "visa_applied",
          "visa_approved_enrolled",
        ].includes(status)
      ) {
        submitted++
      }
      if (["visa_applied", "cas_i20_issued", "visa_approved_enrolled"].includes(status)) {
        visaTotal++
        if (status === "visa_approved_enrolled") visaCompleted++
      }
    })

    const offerRatio = submitted > 0 ? (offers / submitted) * 100 : 0
    const visaSuccessRate = visaTotal > 0 ? (visaCompleted / visaTotal) * 100 : 0

    const totalBilled = filteredPayments.reduce(
      (sum, p) => sum + Number(p.total_amount || 0),
      0
    )
    const totalCollected = filteredPayments.reduce(
      (sum, p) => sum + Number(p.paid_amount || 0),
      0
    )

    // Monthly series (respects active date filter)
    const now = new Date()
    const monthlySlots: {
      key: string
      month: string
      enquiries: number
      enrolments: number
      collected: number
      billed: number
    }[] = []
    const slotMap = new Map<string, number>()

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const key = `${d.getFullYear()}-${d.getMonth()}`
      slotMap.set(key, monthlySlots.length)
      monthlySlots.push({
        key,
        month: MONTH_NAMES[d.getMonth()],
        enquiries: 0,
        enrolments: 0,
        collected: 0,
        billed: 0,
      })
    }

    filteredLeads.forEach((l) => {
      if (!l.created_at) return
      const d = new Date(l.created_at)
      if (Number.isNaN(d.getTime())) return
      const idx = slotMap.get(`${d.getFullYear()}-${d.getMonth()}`)
      if (idx !== undefined) {
        monthlySlots[idx].enquiries += 1
        if (isConverted(l.status)) {
          monthlySlots[idx].enrolments += 1
        }
      }
    })

    filteredPayments.forEach((p) => {
      const dStr = p.payment_date || p.created_at
      if (!dStr) return
      const d = new Date(dStr)
      if (Number.isNaN(d.getTime())) return
      const idx = slotMap.get(`${d.getFullYear()}-${d.getMonth()}`)
      if (idx !== undefined) {
        monthlySlots[idx].collected += Number(p.paid_amount || 0)
        monthlySlots[idx].billed += Number(p.total_amount || 0)
      }
    })

    // Conversion funnel from filtered leads
    const contactedOrBeyond = filteredLeads.filter(
      (l) => !["new", ""].includes((l.status || "").toLowerCase())
    ).length
    const counsellingOrBeyond = filteredLeads.filter((l) =>
      [
        "counselling_scheduled",
        "counselling_completed",
        "interested",
        "application_started",
        "converted",
        "converted to student",
        "enrolled",
        "completed",
      ].includes((l.status || "").toLowerCase())
    ).length

    const funnel = [
      { label: "Total Enquiries", count: filteredLeads.length },
      { label: "Contacted & Qualified", count: contactedOrBeyond },
      { label: "Counselling / Shortlisting", count: counsellingOrBeyond },
      { label: "Converted to Student", count: convertedLeads },
    ]

    // Counsellor performance
    const counsellorStats: Record<string, { leads: number; converted: number }> = {}
    filteredLeads.forEach((lead) => {
      const counsellor = lead.profiles?.full_name || "Unassigned"
      if (!counsellorStats[counsellor]) {
        counsellorStats[counsellor] = { leads: 0, converted: 0 }
      }
      counsellorStats[counsellor].leads++
      if (isConverted(lead.status)) {
        counsellorStats[counsellor].converted++
      }
    })

    const counsellorPerf = Object.entries(counsellorStats)
      .map(([name, data]) => ({
        name,
        leads: data.leads,
        converted: data.converted,
        conversionRate:
          data.leads > 0 ? ((data.converted / data.leads) * 100).toFixed(1) + "%" : "0.0%",
      }))
      .sort((a, b) => b.leads - a.leads)

    return {
      conversionRate,
      offerRatio,
      visaSuccessRate,
      totalBilled,
      totalCollected,
      monthlySlots,
      funnel,
      counsellorPerf,
      hasLeads: filteredLeads.length > 0,
      hasPayments: filteredPayments.length > 0,
      leadCount: filteredLeads.length,
      appCount: filteredApps.length,
    }
  }, [leads, applications, payments, dateRange, customStart, customEnd])

  const handleExportCSV = () => {
    const lines: string[] = [
      `Report Period,"${dateRange}${dateRange === "Custom" ? ` (${customStart || "..."} to ${customEnd || "..."})` : ""}"`,
      "",
      "Metric,Value",
      `Lead Conversion,${metrics.conversionRate.toFixed(1)}%`,
      `Offer Ratio,${metrics.offerRatio.toFixed(1)}%`,
      `Visa Approval Rate,${metrics.visaSuccessRate.toFixed(1)}%`,
      `Total Collected (INR),${metrics.totalCollected}`,
      `Total Billed (INR),${metrics.totalBilled}`,
      "",
      "Month,Enquiries,Enrolments,Collected (INR),Billed (INR)",
      ...metrics.monthlySlots.map((m) => `${m.month},${m.enquiries},${m.enrolments},${m.collected},${m.billed}`),
      "",
      "Counsellor,Assigned Leads,Converted Students,Conversion Rate",
      ...metrics.counsellorPerf.map((c) => `"${c.name}",${c.leads},${c.converted},${c.conversionRate}`),
    ]
    const link = document.createElement("a")
    link.setAttribute("href", encodeURI("data:text/csv;charset=utf-8," + lines.join("\n")))
    link.setAttribute("download", `pathway_reports_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    pwToast.success("Report CSV downloaded")
  }

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header & Date Filters */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)]">Reports</h1>
          <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-0.5">
            Enquiry conversion, offers, visa outcomes, and billing analytics.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2.5">
          <div className="w-40">
            <PwSelect
              aria-label="Filter reports by date range"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value as DatePreset)}
            >
              <option value="All Time">All Time</option>
              <option value="Today">Today</option>
              <option value="This Week">Last 7 Days</option>
              <option value="This Month">This Month</option>
              <option value="This Quarter">This Quarter</option>
              <option value="This Year">This Year</option>
              <option value="Custom">Custom Range</option>
            </PwSelect>
          </div>

          {dateRange === "Custom" && (
            <>
              <div className="w-36">
                <PwInput
                  aria-label="From date"
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                />
              </div>
              <div className="w-36">
                <PwInput
                  aria-label="To date"
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                />
              </div>
            </>
          )}

          <PwButton type="button" size="sm" variant="secondary" onClick={handleExportCSV}>
            <Download className="h-4 w-4" /> Export CSV
          </PwButton>
        </div>
      </div>

      {fetchError ? (
        <PwErrorState
          title="Could not load report data"
          message={fetchError}
          onRetry={() => fetchReportsData(true)}
        />
      ) : loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <PwStatCardSkeleton />
            <PwStatCardSkeleton />
            <PwStatCardSkeleton />
            <PwStatCardSkeleton />
          </div>
          <PwTableSkeleton rows={5} columns={4} />
        </div>
      ) : (
        <>
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <PwStatCard
              title="Lead Conversion"
              value={`${metrics.conversionRate.toFixed(1)}%`}
              subtitle={`From ${metrics.leadCount} enquiries`}
              icon={TrendingUp}
              variant="orange"
            />
            <PwStatCard
              title="Offer Ratio"
              value={`${metrics.offerRatio.toFixed(1)}%`}
              subtitle={`Across ${metrics.appCount} applications`}
              icon={Award}
            />
            <PwStatCard
              title="Visa Approval Rate"
              value={`${metrics.visaSuccessRate.toFixed(1)}%`}
              subtitle="From visa applications"
              icon={CheckCircle2}
            />
            <PwStatCard
              title="Total Collected"
              value={`₹${metrics.totalCollected.toLocaleString("en-IN")}`}
              subtitle={`of ₹${metrics.totalBilled.toLocaleString("en-IN")} billed`}
              icon={IndianRupee}
            />
          </div>

          {/* Enquiries vs Enrolments, Funnel & Billing Charts (lazy loaded) */}
          {mounted && (
            <ReportsAnalyticsCharts
              monthlySlots={metrics.monthlySlots}
              funnel={metrics.funnel}
              hasLeads={metrics.hasLeads}
              hasPayments={metrics.hasPayments}
            />
          )}

          {/* Counsellor Performance Table */}
          <div className="pw-liquid-card-opaque pw-liquid-no-lift overflow-hidden">
            <span className="pw-liquid-sheen" aria-hidden="true" />
            <div className="relative z-[3]">
            <div className="px-6 py-4 border-b border-[rgba(246,215,176,0.14)]">
              <h2 className="text-[16px] font-semibold text-[#FBF3EA] flex items-center gap-2">
                <Award className="h-4 w-4 text-[#F4A261]" />
                Counsellor Performance
              </h2>
              <p className="text-[12px] text-[#C9B5A6] mt-0.5">
                Assigned enquiries, conversions, and conversion rate for the selected date range.
              </p>
            </div>

            {metrics.counsellorPerf.length === 0 ? (
              <div className="p-6">
                <PwEmptyState
                  icon={Award}
                  title="No counsellor performance data in this period"
                  description="Select All Time or add leads to see counsellor attribution."
                  className="border-0 shadow-none bg-transparent"
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[14px] tabular-nums">
                  <thead>
                    <tr className="border-b border-[rgba(246,215,176,0.14)] bg-[rgba(20,13,10,0.52)] text-[#C9B5A6] text-[12px] font-semibold">
                      <th className="py-3 px-5">Counsellor</th>
                      <th className="py-3 px-3">Assigned Leads</th>
                      <th className="py-3 px-3">Converted Students</th>
                      <th className="py-3 px-5 text-right">Conversion Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[rgba(246,215,176,0.1)]">
                    {metrics.counsellorPerf.map((c) => (
                      <tr
                        key={c.name}
                        className="hover:bg-[rgba(246,215,176,0.06)] transition-colors"
                      >
                        <td className="py-3.5 px-5 font-semibold text-[#FBF3EA]">{c.name}</td>
                        <td className="py-3.5 px-3 text-[#C9B5A6]">{c.leads}</td>
                        <td className="py-3.5 px-3 font-semibold text-[#F4A261]">
                          {c.converted}
                        </td>
                        <td className="py-3.5 px-5 text-right font-semibold text-[#FBF3EA]">
                          {c.conversionRate}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
