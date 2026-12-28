"use client"

import * as React from "react"
import { IST_TIMEZONE } from "@/lib/date-time"

// Authentic 5x7 dot-matrix patterns matching the reference LED clock
const DIGIT_PATTERNS: Record<string, string[]> = {
  "0": [
    "01110",
    "10001",
    "10011",
    "10101",
    "11001",
    "10001",
    "01110",
  ],
  "1": [
    "00100",
    "01100",
    "00100",
    "00100",
    "00100",
    "00100",
    "01110",
  ],
  "2": [
    "01110",
    "10001",
    "00001",
    "00110",
    "01000",
    "10000",
    "11111",
  ],
  "3": [
    "01110",
    "10001",
    "00001",
    "00110",
    "00001",
    "10001",
    "01110",
  ],
  "4": [
    "00010",
    "00110",
    "01010",
    "10010",
    "11111",
    "00010",
    "00010",
  ],
  "5": [
    "11111",
    "10000",
    "11110",
    "00001",
    "00001",
    "10001",
    "01110",
  ],
  "6": [
    "01110",
    "10001",
    "10000",
    "11110",
    "10001",
    "10001",
    "01110",
  ],
  "7": [
    "11111",
    "00001",
    "00010",
    "00100",
    "01000",
    "01000",
    "01000",
  ],
  "8": [
    "01110",
    "10001",
    "10001",
    "01110",
    "10001",
    "10001",
    "01110",
  ],
  "9": [
    "01110",
    "10001",
    "10001",
    "01111",
    "00001",
    "10001",
    "01110",
  ],
}

const LETTER_PATTERNS: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
}

function MatrixGlyph({
  pattern,
  dotClassName,
  dimClassName,
}: {
  pattern: string[]
  dotClassName: string
  dimClassName: string
}) {
  return (
    <div className="grid grid-cols-5 gap-[2px]" aria-hidden="true">
      {pattern.flatMap((row, rIdx) =>
        row.split("").map((bit, cIdx) => (
          <span
            key={`${rIdx}-${cIdx}`}
            className={
              bit === "1"
                ? `${dotClassName} rounded-[2px] bg-[#FAF6EE] shadow-[0_0_5px_rgba(255,248,232,0.58)]`
                : `${dimClassName} rounded-[2px] bg-white/[0.08]`
            }
          />
        ))
      )}
    </div>
  )
}

function FlipMatrixDigit({ digit }: { digit: string }) {
  const pattern = DIGIT_PATTERNS[digit] || DIGIT_PATTERNS["0"]
  return (
    <div
      key={digit}
      className="pw-clock-tile relative rounded-[10px] border border-white/15 bg-gradient-to-b from-black/42 via-black/32 to-black/48 px-[6px] py-[7px] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_4px_12px_rgba(0,0,0,0.22)]"
    >
      {/* Subtle flip-clock horizon crease */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-0 right-0 top-1/2 h-px bg-black/35"
      />
      <MatrixGlyph
        pattern={pattern}
        dotClassName="h-[5px] w-[5px] sm:h-[5.5px] sm:w-[5.5px]"
        dimClassName="h-[5px] w-[5px] sm:h-[5.5px] sm:w-[5.5px]"
      />
    </div>
  )
}

interface IstClockSnapshot {
  hh: string
  mm: string
  ss: string
  period: "AM" | "PM"
  dateLabel: string
  fullAria: string
}

function readIstNow(): IstClockSnapshot {
  const now = new Date()
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).formatToParts(now)

  const hh = (parts.find((p) => p.type === "hour")?.value || "12").padStart(2, "0")
  const mm = (parts.find((p) => p.type === "minute")?.value || "00").padStart(2, "0")
  const ss = (parts.find((p) => p.type === "second")?.value || "00").padStart(2, "0")
  const rawPeriod = (parts.find((p) => p.type === "dayPeriod")?.value || "AM").toUpperCase()
  const period: "AM" | "PM" = rawPeriod.startsWith("P") ? "PM" : "AM"

  const dateLabel = new Intl.DateTimeFormat("en-IN", {
    timeZone: IST_TIMEZONE,
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
    .format(now)
    .toUpperCase()

  return {
    hh,
    mm,
    ss,
    period,
    dateLabel,
    fullAria: `${hh}:${mm}:${ss} ${period} IST, ${dateLabel}`,
  }
}

export function LiquidFlipClock() {
  const [snap, setSnap] = React.useState<IstClockSnapshot | null>(null)

  React.useEffect(() => {
    setSnap(readIstNow())
    const timer = window.setInterval(() => {
      setSnap(readIstNow())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const hh = snap?.hh ?? "--"
  const mm = snap?.mm ?? "--"
  const period = snap?.period ?? "AM"
  const showColon = snap ? Number(snap.ss) % 2 === 0 : true

  return (
    <section
      aria-label={snap ? `Live India Time: ${snap.fullAria}` : "Live India Time"}
      className="glass-card-dark rounded-[22px] p-3.5 mt-auto overflow-hidden border border-white/18 shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_10px_24px_-10px_rgba(0,0,0,0.45)]"
    >
      {/* Top row: dot-matrix AM/PM badge + seconds + live IST dot */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="inline-flex items-center gap-[4px] rounded-[7px] bg-black/30 border border-white/12 px-2 py-1">
          <MatrixGlyph
            pattern={LETTER_PATTERNS[period[0]]}
            dotClassName="h-[2.2px] w-[2.2px]"
            dimClassName="h-[2.2px] w-[2.2px]"
          />
          <MatrixGlyph
            pattern={LETTER_PATTERNS[period[1]]}
            dotClassName="h-[2.2px] w-[2.2px]"
            dimClassName="h-[2.2px] w-[2.2px]"
          />
        </div>

        <div className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold tracking-[0.06em] text-white/75 tabular-nums">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-[#E99445] shadow-[0_0_6px_rgba(233,148,69,0.75)]"
          />
          <span>{snap ? `${snap.ss}s` : "--s"}</span>
          <span className="text-white/40">·</span>
          <span>IST</span>
        </div>
      </div>

      {/* Main Dot-Matrix Flip Digits */}
      <div
        className="flex items-center justify-between gap-1.5"
        role="timer"
        aria-live="off"
      >
        <div className="flex items-center gap-1.5">
          <FlipMatrixDigit digit={hh[0] === "-" ? "0" : hh[0]} />
          <FlipMatrixDigit digit={hh[1] === "-" ? "0" : hh[1]} />
        </div>

        <div className="flex flex-col items-center justify-center gap-2 px-0.5" aria-hidden="true">
          <span
            className="h-[5px] w-[5px] rounded-[2px] bg-[#FAF6EE] transition-opacity duration-200"
            style={{
              opacity: showColon ? 0.96 : 0.25,
              boxShadow: showColon ? "0 0 6px rgba(255,248,232,0.7)" : "none",
            }}
          />
          <span
            className="h-[5px] w-[5px] rounded-[2px] bg-[#FAF6EE] transition-opacity duration-200"
            style={{
              opacity: showColon ? 0.96 : 0.25,
              boxShadow: showColon ? "0 0 6px rgba(255,248,232,0.7)" : "none",
            }}
          />
        </div>

        <div className="flex items-center gap-1.5">
          <FlipMatrixDigit digit={mm[0] === "-" ? "0" : mm[0]} />
          <FlipMatrixDigit digit={mm[1] === "-" ? "0" : mm[1]} />
        </div>
      </div>

      {/* Live India Date */}
      <div className="mt-2.5 pt-2 border-t border-white/12 flex items-center justify-between gap-2 text-[11px] font-semibold tracking-[0.04em] text-white/90 tabular-nums">
        <span className="truncate">{snap?.dateLabel ?? "—"}</span>
        <span className="text-[10px] font-medium text-white/55 shrink-0">India</span>
      </div>
    </section>
  )
}
