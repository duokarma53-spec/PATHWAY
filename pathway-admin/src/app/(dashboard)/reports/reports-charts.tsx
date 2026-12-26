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

import { LiquidCard } from "@/components/liquid/liquid-card"
import { LiquidCompactEmpty } from "@/components/liquid/liquid-compact-empty"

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
        <LiquidCard variant="glass" className="p-6 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-[16px] font-semibold text-[#FBF3EA]">
                Enquiries &amp; Conversions
              </h2>
              <p className="text-[12px] text-[#C9B5A6]">
                Last 6 months within selected date filter
              </p>
            </div>
            <div className="flex items-center gap-3 text-[12px] font-medium">
              <span className="flex items-center gap-1.5 text-[#C9B5A6]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#F6D7B0]" /> Enquiries
              </span>
              <span className="flex items-center gap-1.5 text-[#C9B5A6]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#E8742C]" /> Converted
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
                  <defs>
                    <linearGradient id="repAreaEnquiries" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#F6D7B0" stopOpacity={0.38} />
                      <stop offset="100%" stopColor="#8C3F1D" stopOpacity={0.04} />
                    </linearGradient>
                    <linearGradient id="repAreaConverted" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#F4A261" stopOpacity={0.48} />
                      <stop offset="100%" stopColor="#C2531C" stopOpacity={0.06} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 4"
                    vertical={false}
                    stroke="rgba(246, 215, 176, 0.1)"
                  />
                  <XAxis
                    dataKey="month"
                    stroke="#C9B5A6"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#C9B5A6"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1E130D",
                      border: "1px solid rgba(246, 215, 176, 0.24)",
                      borderRadius: "18px",
                      color: "#FBF3EA",
                      fontSize: "12.5px",
                      boxShadow: "0 16px 36px -10px rgba(10, 5, 3, 0.85)",
                    }}
                    labelStyle={{ color: "#F6D7B0", fontWeight: 600 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="enquiries"
                    name="Enquiries"
                    stroke="#F6D7B0"
                    strokeWidth={2}
                    fill="url(#repAreaEnquiries)"
                  />
                  <Area
                    type="monotone"
                    dataKey="enrolments"
                    name="Converted"
                    stroke="#E8742C"
                    strokeWidth={2.5}
                    fill="url(#repAreaConverted)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <LiquidCompactEmpty
                kind="chart"
                sentence="No enquiries recorded in this period."
                actionLabel="Open Leads"
                actionHref="/leads"
              />
            )}
          </div>
        </LiquidCard>

        <LiquidCard variant="glass" className="p-6 space-y-4">
          <div>
            <h2 className="text-[16px] font-semibold text-[#FBF3EA]">
              Lead Conversion Funnel
            </h2>
            <p className="text-[12px] text-[#C9B5A6]">
              Progression across stages for the selected period
            </p>
          </div>

          {hasLeads ? (
            <div className="space-y-4 pt-2">
              {funnel.map((step, i) => {
                const max = funnel[0]?.count || 1
                const pct = Math.round((step.count / max) * 100)
                const barGradient =
                  i === funnel.length - 1
                    ? "linear-gradient(90deg, #C2531C 0%, #F4A261 100%)"
                    : "linear-gradient(90deg, #8C3F1D 0%, #F6D7B0 100%)"
                return (
                  <div key={step.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-[#FBF3EA]">{step.label}</span>
                      <span className="font-bold text-[#F6D7B0] tabular-nums">
                        {step.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[rgba(246,215,176,0.12)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          background: barGradient,
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <LiquidCompactEmpty
              kind="chart"
              sentence="No funnel records in this period."
              actionLabel="Open Leads"
              actionHref="/leads"
            />
          )}
        </LiquidCard>
      </div>

      <LiquidCard variant="glass" className="p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-[16px] font-semibold text-[#FBF3EA] flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#F4A261]" />
              Monthly Billing &amp; Collections (₹)
            </h2>
            <p className="text-[12px] text-[#C9B5A6]">
              Billed amounts vs collected payments over the last 6 months in range.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[12px] font-medium">
            <span className="flex items-center gap-1.5 text-[#C9B5A6]">
              <span className="h-3 w-3 rounded-[4px] bg-[#E8742C]" /> Collected
            </span>
            <span className="flex items-center gap-1.5 text-[#C9B5A6]">
              <span className="h-3 w-3 rounded-[4px] bg-[#F6D7B0]" /> Billed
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
                <defs>
                  <linearGradient id="repBarCollected" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F4A261" />
                    <stop offset="55%" stopColor="#E8742C" />
                    <stop offset="100%" stopColor="#C2531C" />
                  </linearGradient>
                  <linearGradient id="repBarBilled" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F6D7B0" />
                    <stop offset="100%" stopColor="#8C3F1D" />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 4"
                  vertical={false}
                  stroke="rgba(246, 215, 176, 0.1)"
                />
                <XAxis
                  dataKey="month"
                  stroke="#C9B5A6"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#C9B5A6"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: "rgba(246, 215, 176, 0.06)" }}
                  contentStyle={{
                    backgroundColor: "#1E130D",
                    border: "1px solid rgba(246, 215, 176, 0.24)",
                    borderRadius: "18px",
                    color: "#FBF3EA",
                    fontSize: "12.5px",
                    boxShadow: "0 16px 36px -10px rgba(10, 5, 3, 0.85)",
                  }}
                  labelStyle={{ color: "#F6D7B0", fontWeight: 600 }}
                />
                <Bar
                  dataKey="collected"
                  name="Collected (₹)"
                  fill="url(#repBarCollected)"
                  radius={[8, 8, 2, 2]}
                  barSize={24}
                />
                <Bar
                  dataKey="billed"
                  name="Billed (₹)"
                  fill="url(#repBarBilled)"
                  radius={[8, 8, 2, 2]}
                  barSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <LiquidCompactEmpty
              kind="chart"
              sentence="No payment records in this period."
              actionLabel="Open Payments"
              actionHref="/payments"
            />
          )}
        </div>
      </LiquidCard>
    </>
  )
}
