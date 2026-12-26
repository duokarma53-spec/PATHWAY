"use client"

import * as React from "react"
import {
  Award,
  BarChart3,
  CheckCircle2,
  Download,
  IndianRupee,
  TrendingUp,
} from "lucide-react"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import { createClient } from "@/lib/supabase/client"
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

  const fetchReportsData = React.useCallback(async () => {
    setFetchError(null)
    try {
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
      if (leadsRes.data) setLeads(leadsRes.data)
      if (appsRes.data) setApplications(appsRes.data)
      if (payRes.data) setPayments(payRes.data)
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : "Failed to load report analytics")
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    setMounted(true)
    fetchReportsData()

    const supabase = createClient()
    const channel = supabase
      .channel("reports-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "leads" }, fetchReportsData)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "applications" },
        fetchReportsData
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, fetchReportsData)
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
          onRetry={fetchReportsData}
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

          {/* Enquiries vs Enrolments & Monthly Enrolments Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-[18px] border border-[var(--pw-border)] bg-[var(--pw-surface)] shadow-[var(--pw-shadow-card)] p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-[16px] font-semibold text-[var(--pw-ink)]">
                    Enquiries &amp; Conversions
                  </h2>
                  <p className="text-[12px] text-[var(--pw-ink-secondary)]">
                    Last 6 months within selected date filter
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[12px] font-medium">
                  <span className="flex items-center gap-1.5 text-[var(--pw-ink)]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--pw-ink)]" /> Enquiries
                  </span>
                  <span className="flex items-center gap-1.5 text-[var(--pw-ink)]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--pw-orange)]" /> Converted
                  </span>
                </div>
              </div>

              <div className="h-[240px] w-full">
                {mounted && metrics.hasLeads ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={metrics.monthlySlots}
                      margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E6E4DD" />
                      <XAxis
                        dataKey="month"
                        stroke="#78746A"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        stroke="#78746A"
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
                      <Area
                        type="monotone"
                        dataKey="enquiries"
                        name="Enquiries"
                        stroke="#1C1B17"
                        strokeWidth={2}
                        fill="#ECEBE6"
                      />
                      <Area
                        type="monotone"
                        dataKey="enrolments"
                        name="Converted"
                        stroke="#F05A28"
                        strokeWidth={2}
                        fill="#FEF0EA"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-[13px] text-[var(--pw-ink-muted)] border border-dashed border-[var(--pw-border)] rounded-[14px]">
                    No enquiries recorded in this period.
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-[18px] border border-[var(--pw-border)] bg-[var(--pw-surface)] shadow-[var(--pw-shadow-card)] p-5 space-y-4">
              <div>
                <h2 className="text-[16px] font-semibold text-[var(--pw-ink)]">
                  Lead Conversion Funnel
                </h2>
                <p className="text-[12px] text-[var(--pw-ink-secondary)]">
                  Progression across stages for the selected period
                </p>
              </div>

              {metrics.hasLeads ? (
                <div className="space-y-4 pt-2">
                  {metrics.funnel.map((step, i) => {
                    const max = metrics.funnel[0]?.count || 1
                    const pct = Math.round((step.count / max) * 100)
                    return (
                      <div key={step.label} className="space-y-1.5">
                        <div className="flex items-center justify-between text-[13px]">
                          <span className="font-medium text-[var(--pw-ink)]">{step.label}</span>
                          <span className="font-bold text-[var(--pw-ink)] tabular-nums">
                            {step.count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-[var(--pw-surface-muted)] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: i === metrics.funnel.length - 1 ? "#F05A28" : "#1C1B17",
                            }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <div className="h-[240px] flex items-center justify-center text-[13px] text-[var(--pw-ink-muted)] border border-dashed border-[var(--pw-border)] rounded-[14px]">
                  No funnel records in this period.
                </div>
              )}
            </div>
          </div>

          {/* Monthly Billing & Collections Chart */}
          <div className="rounded-[18px] border border-[var(--pw-border)] bg-[var(--pw-surface)] shadow-[var(--pw-shadow-card)] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-[16px] font-semibold text-[var(--pw-ink)] flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-[var(--pw-orange)]" />
                  Monthly Billing &amp; Collections (₹)
                </h2>
                <p className="text-[12px] text-[var(--pw-ink-secondary)]">
                  Billed amounts vs collected payments over the last 6 months in range.
                </p>
              </div>
              <div className="flex items-center gap-4 text-[12px] font-medium">
                <span className="flex items-center gap-1.5 text-[var(--pw-ink)]">
                  <span className="h-3 w-3 rounded-[4px] bg-[var(--pw-orange)]" /> Collected
                </span>
                <span className="flex items-center gap-1.5 text-[var(--pw-ink-secondary)]">
                  <span className="h-3 w-3 rounded-[4px] bg-[var(--pw-ink)]" /> Billed
                </span>
              </div>
            </div>

            <div className="h-[260px] w-full">
              {mounted && metrics.hasPayments ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={metrics.monthlySlots}
                    margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E6E4DD" />
                    <XAxis
                      dataKey="month"
                      stroke="#78746A"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      stroke="#78746A"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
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
                      dataKey="collected"
                      name="Collected (₹)"
                      fill="#F05A28"
                      radius={[6, 6, 0, 0]}
                      barSize={24}
                    />
                    <Bar
                      dataKey="billed"
                      name="Billed (₹)"
                      fill="#1C1B17"
                      radius={[6, 6, 0, 0]}
                      barSize={24}
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-[13px] text-[var(--pw-ink-muted)] border border-dashed border-[var(--pw-border)] rounded-[14px]">
                  No payment records in this period.
                </div>
              )}
            </div>
          </div>

          {/* Counsellor Performance Table */}
          <div className="rounded-[18px] border border-[var(--pw-border)] bg-[var(--pw-surface)] shadow-[var(--pw-shadow-card)] overflow-hidden">
            <div className="px-6 py-4 border-b border-[var(--pw-border)]">
              <h2 className="text-[16px] font-semibold text-[var(--pw-ink)] flex items-center gap-2">
                <Award className="h-4 w-4 text-[var(--pw-orange)]" />
                Counsellor Performance
              </h2>
              <p className="text-[12px] text-[var(--pw-ink-secondary)] mt-0.5">
                Assigned enquiries, conversions, and conversion rate for the selected date range.
              </p>
            </div>

            {metrics.counsellorPerf.length === 0 ? (
              <div className="p-6">
                <PwEmptyState
                  icon={Award}
                  title="No counsellor performance data in this period"
                  description="Select All Time or add leads to see counsellor attribution."
                  className="border-0 shadow-none"
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[14px] tabular-nums">
                  <thead>
                    <tr className="border-b border-[var(--pw-border)] bg-[var(--pw-surface-subtle)] text-[var(--pw-ink-muted)] text-[12px] font-semibold">
                      <th className="py-3 px-5">Counsellor</th>
                      <th className="py-3 px-3">Assigned Leads</th>
                      <th className="py-3 px-3">Converted Students</th>
                      <th className="py-3 px-5 text-right">Conversion Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--pw-border)]">
                    {metrics.counsellorPerf.map((c) => (
                      <tr
                        key={c.name}
                        className="hover:bg-[var(--pw-surface-subtle)] transition-colors"
                      >
                        <td className="py-3.5 px-5 font-semibold text-[var(--pw-ink)]">{c.name}</td>
                        <td className="py-3.5 px-3 text-[var(--pw-ink-secondary)]">{c.leads}</td>
                        <td className="py-3.5 px-3 font-semibold text-[var(--pw-success)]">
                          {c.converted}
                        </td>
                        <td className="py-3.5 px-5 text-right font-semibold text-[var(--pw-ink)]">
                          {c.conversionRate}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
