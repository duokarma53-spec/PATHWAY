"use client"

import * as React from "react"
import { IST_TIMEZONE } from "@/lib/date-time"

// Authentic 5x7 dot-matrix patterns matching the reference LED clock
const DIGIT_PATTERNS: Record<string, string[]> = {
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["01110", "10001", "00001", "00110", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10001", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "10001", "01110"],
}

const LETTER_PATTERNS: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
}

function MatrixGlyph({
  pattern,
  dotSize,
  gap,
}: {
  pattern: string[]
  dotSize: string
  gap: string
}) {
  return (
    <div className={`grid grid-cols-5 ${gap}`} aria-hidden="true">
      {pattern.flatMap((row, rIdx) =>
        row.split("").map((bit, cIdx) => (
          <span
            key={`${rIdx}-${cIdx}`}
            className={
              bit === "1"
                ? `${dotSize} rounded-[1.5px] bg-[#FAF6EE] shadow-[0_0_4px_rgba(255,248,232,0.55)]`
                : `${dotSize} rounded-[1.5px] bg-white/[0.09]`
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
      className="pw-clock-tile relative shrink-0 rounded-[7px] sm:rounded-[8px] border border-white/15 bg-gradient-to-b from-black/50 via-black/35 to-black/55 px-[3.5px] py-[4px] sm:px-[5px] sm:py-[5px] shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_3px_10px_rgba(0,0,0,0.28)]"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-0 right-0 top-1/2 h-px bg-black/40"
      />
      <MatrixGlyph
        pattern={pattern}
        dotSize="h-[2.8px] w-[2.8px] sm:h-[3.5px] sm:w-[3.5px]"
        gap="gap-[1px] sm:gap-[1.5px]"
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

  const hh = snap?.hh ?? "00"
  const mm = snap?.mm ?? "00"
  const period = snap?.period ?? "AM"
  const showColon = snap ? Number(snap.ss) % 2 === 0 : true

  return (
    <div
      role="timer"
      aria-live="off"
      aria-label={snap ? `Live India Time: ${snap.fullAria}` : "Live India Time"}
      className="shrink-0 inline-flex items-center gap-2 sm:gap-3 rounded-[16px] sm:rounded-[18px] px-2.5 sm:px-3 py-1.5 sm:py-2 border border-white/45 bg-gradient-to-br from-[#342E28]/90 via-[#25201B]/95 to-[#1D1915]/95 backdrop-blur-xl shadow-[0_12px_28px_-10px_rgba(32,25,18,0.45),inset_0_1px_0_rgba(255,250,240,0.28)] select-none max-w-full"
    >
      {/* Dot-matrix Flip Digits HH:MM */}
      <div className="flex items-center gap-[3px] sm:gap-1 shrink-0">
        <FlipMatrixDigit digit={hh[0]} />
        <FlipMatrixDigit digit={hh[1]} />

        <div className="flex flex-col items-center justify-center gap-1 sm:gap-1.5 px-[1px] sm:px-0.5" aria-hidden="true">
          <span
            className="h-[3px] w-[3px] sm:h-[3.5px] sm:w-[3.5px] rounded-[1.5px] bg-[#FAF6EE] transition-opacity duration-200"
            style={{
              opacity: showColon ? 0.96 : 0.22,
              boxShadow: showColon ? "0 0 5px rgba(255,248,232,0.7)" : "none",
            }}
          />
          <span
            className="h-[3px] w-[3px] sm:h-[3.5px] sm:w-[3.5px] rounded-[1.5px] bg-[#FAF6EE] transition-opacity duration-200"
            style={{
              opacity: showColon ? 0.96 : 0.22,
              boxShadow: showColon ? "0 0 5px rgba(255,248,232,0.7)" : "none",
            }}
          />
        </div>

        <FlipMatrixDigit digit={mm[0]} />
        <FlipMatrixDigit digit={mm[1]} />
      </div>

      {/* AM/PM + Seconds + Live Date */}
      <div className="flex flex-col justify-center gap-1 min-w-0 pl-2 sm:pl-2.5 border-l border-white/15">
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-[2.5px] rounded-[5px] bg-black/35 border border-white/15 px-1.5 py-[2.5px] shrink-0">
            <MatrixGlyph
              pattern={LETTER_PATTERNS[period[0]]}
              dotSize="h-[1.8px] w-[1.8px] sm:h-[2px] sm:w-[2px]"
              gap="gap-[1px]"
            />
            <MatrixGlyph
              pattern={LETTER_PATTERNS[period[1]]}
              dotSize="h-[1.8px] w-[1.8px] sm:h-[2px] sm:w-[2px]"
              gap="gap-[1px]"
            />
          </span>
          <span className="inline-flex items-center gap-1 text-[9.5px] sm:text-[10px] font-semibold text-white/80 tabular-nums shrink-0">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-[#E99445] shadow-[0_0_5px_rgba(233,148,69,0.75)]"
            />
            {snap ? `${snap.ss}s` : "--s"}
          </span>
        </div>

        <span className="text-[9.5px] sm:text-[10px] font-semibold tracking-[0.03em] sm:tracking-[0.04em] text-[#FAF6EE]/90 tabular-nums whitespace-nowrap">
          {snap?.dateLabel ?? "—"}
        </span>
      </div>
    </div>
  )
}
