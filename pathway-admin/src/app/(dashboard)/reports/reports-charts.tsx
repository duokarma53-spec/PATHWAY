"use client"

import * as React from "react"
import { BarChart3 } from "lucide-react"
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

export interface ReportMonthlySlot {
  key: string
  month: string
  enquiries: number
  enrolments: number
  collected: number
  billed: number
}

export function ReportsAnalyticsCharts({
  monthlySlots,
  funnel,
  hasLeads,
  hasPayments,
}: {
  monthlySlots: ReportMonthlySlot[]
  funnel: { label: string; count: number }[]
  hasLeads: boolean
  hasPayments: boolean
}) {
  return (
    <>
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
            {hasLeads ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={monthlySlots}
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

          {hasLeads ? (
            <div className="space-y-4 pt-2">
              {funnel.map((step, i) => {
                const max = funnel[0]?.count || 1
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
                          backgroundColor: i === funnel.length - 1 ? "#F05A28" : "#1C1B17",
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
          {hasPayments ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlySlots}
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
    </>
  )
}
