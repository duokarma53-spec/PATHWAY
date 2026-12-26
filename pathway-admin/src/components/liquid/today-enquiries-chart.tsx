"use client"

import * as React from "react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"

export interface AnalyticsChartPoint {
  label: string
  revenue: number
  activity: number
  enquiries: number
  applications: number
}

function formatAxisInr(value: number): string {
  if (value <= 0) return "₹0"
  if (value >= 100_000) return `₹${(value / 100_000).toFixed(1).replace(/\.0$/, "")}L`
  if (value >= 1_000) return `₹${Math.round(value / 1_000)}k`
  return `₹${Math.round(value)}`
}

interface CustomTooltipProps {
  active?: boolean
  payload?: Array<{ payload?: AnalyticsChartPoint }>
  showRevenueAxis: boolean
}

function GlassChartTooltip({ active, payload, showRevenueAxis }: CustomTooltipProps) {
  if (!active || !payload?.length || !payload[0]?.payload) return null
  const pt = payload[0].payload
  return (
    <div className="glass-overlay rounded-[14px] px-3.5 py-2.5 text-[12px] text-[#33312E] min-w-[155px]">
      <p className="font-semibold text-[#33312E] mb-1">{pt.label}</p>
      {showRevenueAxis && (
        <div className="flex items-center justify-between gap-4">
          <span className="text-[#77736C]">Collected</span>
          <span className="font-bold text-[#B45D14] tabular-nums">
            ₹{Math.round(pt.revenue).toLocaleString("en-IN")}
          </span>
        </div>
      )}
      <div className="flex items-center justify-between gap-4 mt-0.5">
        <span className="text-[#77736C]">Enquiries</span>
        <span className="font-semibold text-[#33312E] tabular-nums">{pt.enquiries}</span>
      </div>
      <div className="flex items-center justify-between gap-4 mt-0.5">
        <span className="text-[#77736C]">Applications</span>
        <span className="font-semibold text-[#33312E] tabular-nums">{pt.applications}</span>
      </div>
    </div>
  )
}

export function TodayEnquiriesChart({
  data,
  showRevenueAxis,
}: {
  data: AnalyticsChartPoint[]
  showRevenueAxis: boolean
}) {
  const dataKey = showRevenueAxis ? "revenue" : "activity"

  return (
    <div className="h-[205px] w-full pt-1">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="pwChampagneAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E99445" stopOpacity={0.28} />
              <stop offset="70%" stopColor="#E99445" stopOpacity={0.06} />
              <stop offset="100%" stopColor="#E99445" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 4"
            vertical={false}
            stroke="rgba(143, 130, 112, 0.22)"
          />
          <XAxis
            dataKey="label"
            stroke="#8F8270"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            minTickGap={18}
          />
          <YAxis
            stroke="#8F8270"
            fontSize={11}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            tickFormatter={(v) =>
              showRevenueAxis ? formatAxisInr(Number(v)) : String(Math.round(Number(v)))
            }
          />
          <Tooltip
            cursor={{ stroke: "rgba(233, 148, 69, 0.35)", strokeWidth: 1.5 }}
            content={<GlassChartTooltip showRevenueAxis={showRevenueAxis} />}
          />
          <Area
            type="monotone"
            dataKey={dataKey}
            stroke="#E99445"
            strokeWidth={2.75}
            fillOpacity={1}
            fill="url(#pwChampagneAreaFill)"
            activeDot={{
              r: 5,
              fill: "#E99445",
              stroke: "#FFFFFF",
              strokeWidth: 2,
            }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
