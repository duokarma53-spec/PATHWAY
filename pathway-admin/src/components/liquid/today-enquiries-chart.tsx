"use client"

import * as React from "react"
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts"

export interface MonthlyTrendPoint {
  month: string
  enquiries: number
  enrolments: number
}

export function TodayEnquiriesChart({ data }: { data: MonthlyTrendPoint[] }) {
  return (
    <div className="h-[256px] w-full pt-1">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 6, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="pwLiquidBarEnquiries" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F4A261" />
              <stop offset="55%" stopColor="#E8742C" />
              <stop offset="100%" stopColor="#C2531C" />
            </linearGradient>
            <linearGradient id="pwLiquidBarStudents" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F6D7B0" />
              <stop offset="100%" stopColor="#8C3F1D" />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 4"
            vertical={false}
            stroke="rgba(246, 215, 176, 0.09)"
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
            dataKey="enquiries"
            name="Enquiries"
            fill="url(#pwLiquidBarEnquiries)"
            radius={[8, 8, 2, 2]}
            barSize={18}
          />
          <Bar
            dataKey="enrolments"
            name="Students"
            fill="url(#pwLiquidBarStudents)"
            radius={[8, 8, 2, 2]}
            barSize={18}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
