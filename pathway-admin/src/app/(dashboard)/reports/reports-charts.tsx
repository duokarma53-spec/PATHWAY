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
        <LiquidCard variant="glass" className="glass-panel p-6 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-[16px] font-bold text-[#33312E]">
                Enquiries &amp; Conversions
              </h2>
              <p className="text-[12px] text-[#77736C]">
                Last 6 months within selected date filter
              </p>
            </div>
            <div className="flex items-center gap-3 text-[12px] font-medium">
              <span className="flex items-center gap-1.5 text-[#77736C]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#59AD58]" /> Enquiries
              </span>
              <span className="flex items-center gap-1.5 text-[#77736C]">
                <span className="h-2.5 w-2.5 rounded-full bg-[#E99445]" /> Converted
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
                      <stop offset="0%" stopColor="#59AD58" stopOpacity={0.28} />
                      <stop offset="100%" stopColor="#59AD58" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="repAreaConverted" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#E99445" stopOpacity={0.34} />
                      <stop offset="100%" stopColor="#E99445" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 4"
                    vertical={false}
                    stroke="rgba(143, 130, 112, 0.22)"
                  />
                  <XAxis
                    dataKey="month"
                    stroke="#8F8270"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#8F8270"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "rgba(252, 246, 236, 0.94)",
                      border: "1px solid rgba(255, 255, 255, 0.65)",
                      borderRadius: "16px",
                      color: "#33312E",
                      fontSize: "12.5px",
                      boxShadow: "0 16px 36px -10px rgba(45, 37, 28, 0.24)",
                    }}
                    labelStyle={{ color: "#B45D14", fontWeight: 600 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="enquiries"
                    name="Enquiries"
                    stroke="#59AD58"
                    strokeWidth={2}
                    fill="url(#repAreaEnquiries)"
                  />
                  <Area
                    type="monotone"
                    dataKey="enrolments"
                    name="Converted"
                    stroke="#E99445"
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

        <LiquidCard variant="glass" className="glass-panel p-6 space-y-4">
          <div>
            <h2 className="font-display text-[16px] font-bold text-[#33312E]">
              Lead Conversion Funnel
            </h2>
            <p className="text-[12px] text-[#77736C]">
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
                    ? "linear-gradient(90deg, #59AD58 0%, #3B8E3A 100%)"
                    : "linear-gradient(90deg, #E99445 0%, #D8A65E 100%)"
                return (
                  <div key={step.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-medium text-[#33312E]">{step.label}</span>
                      <span className="font-bold text-[#B45D14] tabular-nums">
                        {step.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#8F8270]/18 overflow-hidden">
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

      <LiquidCard variant="glass" className="glass-panel p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-[16px] font-bold text-[#33312E] flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-[#E99445]" />
              Monthly Billing &amp; Collections (₹)
            </h2>
            <p className="text-[12px] text-[#77736C]">
              Billed amounts vs collected payments over the last 6 months in range.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[12px] font-medium">
            <span className="flex items-center gap-1.5 text-[#77736C]">
              <span className="h-3 w-3 rounded-[4px] bg-[#E99445]" /> Collected
            </span>
            <span className="flex items-center gap-1.5 text-[#77736C]">
              <span className="h-3 w-3 rounded-[4px] bg-[#2876C5]" /> Billed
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
                    <stop offset="0%" stopColor="#E99445" />
                    <stop offset="100%" stopColor="#D88332" />
                  </linearGradient>
                  <linearGradient id="repBarBilled" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2876C5" />
                    <stop offset="100%" stopColor="#1E5B9A" />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 4"
                  vertical={false}
                  stroke="rgba(143, 130, 112, 0.22)"
                />
                <XAxis
                  dataKey="month"
                  stroke="#8F8270"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#8F8270"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: "rgba(143, 130, 112, 0.10)" }}
                  contentStyle={{
                    backgroundColor: "rgba(252, 246, 236, 0.94)",
                    border: "1px solid rgba(255, 255, 255, 0.65)",
                    borderRadius: "16px",
                    color: "#33312E",
                    fontSize: "12.5px",
                    boxShadow: "0 16px 36px -10px rgba(45, 37, 28, 0.24)",
                  }}
                  labelStyle={{ color: "#B45D14", fontWeight: 600 }}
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
