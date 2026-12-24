"use client"

import * as React from "react"
import {
  Download,
  Award,
} from "lucide-react"
import { NativeSelect } from "@/components/ui/select"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/ui/empty-state"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts"
import { toast } from "sonner"
import { createClient } from "@/lib/supabase/client"
import {
  LeadTrendChart,
  EnrolmentsBarChart,
  ConversionFunnel,
} from "@/components/dashboard/crm-dashboard-charts"

function getRangeCutoff(dateRange: string): Date | null {
  const now = new Date()
  if (dateRange === "Today") {
    const start = new Date(now)
    start.setHours(0, 0, 0, 0)
    return start
  }
  if (dateRange === "This Week") {
    const start = new Date(now)
    start.setDate(start.getDate() - 7)
    return start
  }
  if (dateRange === "This Month") {
    return new Date(now.getFullYear(), now.getMonth(), 1)
  }
  if (dateRange === "This Quarter") {
    const qMonth = Math.floor(now.getMonth() / 3) * 3
    return new Date(now.getFullYear(), qMonth, 1)
  }
  if (dateRange === "This Year") {
    return new Date(now.getFullYear(), 0, 1)
  }
  return null
}

export function ReportsClientView() {
  const [dateRange, setDateRange] = React.useState("All Time")
  const [mounted, setMounted] = React.useState(false)

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [leads, setLeads] = React.useState<any[]>([])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [applications, setApplications] = React.useState<any[]>([])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [payments, setPayments] = React.useState<any[]>([])

  React.useEffect(() => {
    setMounted(true)
    const supabase = createClient()

    async function fetchReportsData() {
      const [leadsRes, appsRes, payRes] = await Promise.all([
        supabase.from("leads").select("*, profiles(full_name)"),
        supabase.from("applications").select("*"),
        supabase.from("payments").select("total_amount, paid_amount, payment_date, created_at"),
      ])
      if (leadsRes.data) setLeads(leadsRes.data)
      if (appsRes.data) setApplications(appsRes.data)
      if (payRes.data) setPayments(payRes.data)
    }

    fetchReportsData()

    const channel = supabase
      .channel("reports-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "leads" }, fetchReportsData)
      .on("postgres_changes", { event: "*", schema: "public", table: "applications" }, fetchReportsData)
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, fetchReportsData)
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const metrics = React.useMemo(() => {
    const cutoff = getRangeCutoff(dateRange)
    const inRange = (dateStr?: string | null) => {
      if (!cutoff) return true
      if (!dateStr) return false
      const d = new Date(dateStr)
      return !Number.isNaN(d.getTime()) && d >= cutoff
    }

    const filteredLeads = leads.filter((l) => inRange(l.created_at))
    const filteredApps = applications.filter((a) => inRange(a.created_at))
    const filteredPayments = payments.filter((p) => inRange(p.payment_date || p.created_at))

    const convertedLeads = filteredLeads.filter((lead) => {
      const status = (lead.status || "").toLowerCase()
      return status === "enrolled" || status === "converted" || status === "converted to student"
    }).length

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

    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
    const billedByMonth = new Array(12).fill(0)
    const collectedByMonth = new Array(12).fill(0)
    payments.forEach((p) => {
      const dStr = p.payment_date || p.created_at
      if (!dStr) return
      const d = new Date(dStr)
      if (Number.isNaN(d.getTime())) return
      billedByMonth[d.getMonth()] += Number(p.total_amount || 0)
      collectedByMonth[d.getMonth()] += Number(p.paid_amount || 0)
    })

    const currentMonth = new Date().getMonth()
    const monthlyData = []
    for (let i = 5; i >= 0; i--) {
      let m = currentMonth - i
      if (m < 0) m += 12
      monthlyData.push({
        month: months[m],
        collected: collectedByMonth[m],
        billed: billedByMonth[m],
      })
    }

    const counsellorStats: Record<string, { leads: number; converted: number }> = {}
    filteredLeads.forEach((lead) => {
      const counsellor = lead.profiles?.full_name || "Unassigned"
      if (!counsellorStats[counsellor]) {
        counsellorStats[counsellor] = { leads: 0, converted: 0 }
      }
      counsellorStats[counsellor].leads++
      const status = (lead.status || "").toLowerCase()
      if (status === "enrolled" || status === "converted" || status === "converted to student") {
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
      monthlyData,
      counsellorPerf,
      hasPayments: payments.length > 0,
    }
  }, [leads, applications, payments, dateRange])

  const handleExportCSV = () => {
    const headers = ["Counsellor", "Assigned Leads", "Converted Students", "Conversion Rate"]
    const rows = metrics.counsellorPerf.map((c) => [
      `"${c.name}"`,
      c.leads,
      c.converted,
      c.conversionRate,
    ])
    const link = document.createElement("a")
    link.setAttribute(
      "href",
      encodeURI("data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n"))
    )
    link.setAttribute("download", `pathway_reports_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast.success("Report CSV downloaded")
  }

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[var(--ds-text)]">Reports</h1>
          <p className="text-[14px] text-[var(--ds-text-secondary)] mt-0.5">
            Enquiry conversion, offers, visa outcomes, and billing summary.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <NativeSelect
            aria-label="Filter reports by date range"
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            className="h-9 sm:w-auto"
          >
            <option value="All Time">All Time</option>
            <option value="Today">Today</option>
            <option value="This Week">This Week</option>
            <option value="This Month">This Month</option>
            <option value="This Quarter">This Quarter</option>
            <option value="This Year">This Year</option>
          </NativeSelect>

          <Button type="button" size="sm" variant="secondary" onClick={handleExportCSV}>
            <Download className="h-4 w-4 mr-1.5" /> Export CSV
          </Button>
        </div>
      </div>

      {/* Top 4 Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4 space-y-1">
          <p className="text-[12px] text-[var(--ds-text-secondary)] font-medium">Lead Conversion</p>
          <p className="text-[24px] font-bold text-[var(--ds-success)] tabular-nums">
            {metrics.conversionRate.toFixed(1)}%
          </p>
          <p className="text-[12px] text-[var(--ds-text-secondary)]">Converted to student</p>
        </div>

        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4 space-y-1">
          <p className="text-[12px] text-[var(--ds-text-secondary)] font-medium">Offer Ratio</p>
          <p className="text-[24px] font-bold text-[var(--ds-accent)] tabular-nums">
            {metrics.offerRatio.toFixed(1)}%
          </p>
          <p className="text-[12px] text-[var(--ds-text-secondary)]">From submitted apps</p>
        </div>

        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4 space-y-1">
          <p className="text-[12px] text-[var(--ds-text-secondary)] font-medium">Visa Approval Rate</p>
          <p className="text-[24px] font-bold text-[var(--ds-accent)] tabular-nums">
            {metrics.visaSuccessRate.toFixed(1)}%
          </p>
          <p className="text-[12px] text-[var(--ds-text-secondary)]">From visa applications</p>
        </div>

        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4 space-y-1">
          <p className="text-[12px] text-[var(--ds-text-secondary)] font-medium">Total Collected</p>
          <p className="text-[24px] font-bold text-[var(--ds-text)] tabular-nums">
            ₹{metrics.totalCollected.toLocaleString("en-IN")}
          </p>
          <p className="text-[12px] text-[var(--ds-text-secondary)] tabular-nums">
            of ₹{metrics.totalBilled.toLocaleString("en-IN")} billed
          </p>
        </div>
      </div>

      {/* Lead & Enrolment Charts moved from Dashboard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-5 space-y-3">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--ds-text)]">Lead &amp; Conversion Trend</h2>
            <p className="text-[12px] text-[var(--ds-text-secondary)]">
              Last 6 months of incoming enquiries and conversions.
            </p>
          </div>
          <LeadTrendChart />
        </div>

        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-5 space-y-3">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--ds-text)]">Monthly Enrolments</h2>
            <p className="text-[12px] text-[var(--ds-text-secondary)]">
              Confirmed student conversions over the past 6 months.
            </p>
          </div>
          <EnrolmentsBarChart />
        </div>
      </div>

      {/* Funnel */}
      <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-5 space-y-3">
        <div>
          <h2 className="text-[16px] font-semibold text-[var(--ds-text)]">Lead Conversion Funnel</h2>
          <p className="text-[12px] text-[var(--ds-text-secondary)]">
            Progression across enquiry stages from intake to conversion.
          </p>
        </div>
        <ConversionFunnel />
      </div>

      {/* Revenue Trajectory Chart */}
      <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold text-[var(--ds-text)]">
              Monthly Billing &amp; Collections (₹)
            </h2>
            <p className="text-[12px] text-[var(--ds-text-secondary)]">
              Recorded consultancy invoices vs collected payments over the last 6 months.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[12px] font-medium">
            <span className="flex items-center gap-1.5 text-[var(--ds-text)]">
              <span className="h-3 w-3 rounded-[4px] bg-[var(--ds-accent)]" /> Collected
            </span>
            <span className="flex items-center gap-1.5 text-[var(--ds-text-secondary)]">
              <span className="h-3 w-3 rounded-[4px] bg-[var(--ds-border)]" /> Billed
            </span>
          </div>
        </div>

        <div className="h-[260px] w-full pt-2">
          {mounted && metrics.hasPayments ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metrics.monthlyData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#D5DBE1" />
                <XAxis dataKey="month" stroke="#4F5B66" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#4F5B66" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #D5DBE1",
                    borderRadius: "8px",
                    color: "#1A1F24",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="collected" name="Collected (₹)" fill="#0F6B66" radius={[4, 4, 0, 0]} barSize={24} />
                <Bar dataKey="billed" name="Billed (₹)" fill="#D5DBE1" radius={[4, 4, 0, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-[14px] text-[var(--ds-text-secondary)] border border-dashed border-[var(--ds-border)] rounded-[8px]">
              No payment records logged yet.
            </div>
          )}
        </div>
      </div>

      {/* Counsellor Workload & Performance Table */}
      <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] overflow-hidden">
        <div className="p-4 border-b border-[var(--ds-border)]">
          <h2 className="text-[16px] font-semibold text-[var(--ds-text)] flex items-center gap-2">
            <Award className="h-4 w-4 text-[var(--ds-accent)]" />
            Counsellor Performance
          </h2>
          <p className="text-[12px] text-[var(--ds-text-secondary)] mt-0.5">
            Assigned enquiries, conversions, and conversion rate by counsellor.
          </p>
        </div>

        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-[14px] tabular-nums">
            <thead>
              <tr className="border-b border-[var(--ds-border)] bg-[var(--ds-bg)] text-[var(--ds-text-secondary)] text-[12px] font-semibold">
                <th className="py-3 px-4">Counsellor</th>
                <th className="py-3 px-3">Assigned Leads</th>
                <th className="py-3 px-3">Converted Students</th>
                <th className="py-3 px-4 text-right">Conversion Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ds-border)]">
              {metrics.counsellorPerf.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-6">
                    <EmptyState
                      icon={Award}
                      title="No counsellor performance data in this period"
                      description="Select All Time or add leads to see counsellor attribution."
                      className="border-0"
                    />
                  </td>
                </tr>
              ) : (
                metrics.counsellorPerf.map((c) => (
                  <tr key={c.name} className="hover:bg-[var(--ds-bg)] transition-colors">
                    <td className="py-3 px-4 font-semibold text-[var(--ds-text)]">{c.name}</td>
                    <td className="py-3 px-3 text-[var(--ds-text-secondary)]">{c.leads}</td>
                    <td className="py-3 px-3 font-medium text-[var(--ds-success)]">{c.converted}</td>
                    <td className="py-3 px-4 text-right font-semibold text-[var(--ds-text)]">
                      {c.conversionRate}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
