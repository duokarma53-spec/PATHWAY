"use client"

import * as React from "react"
import Link from "next/link"
import { createPortal } from "react-dom"
import { usePathname } from "next/navigation"
import {
  AlertCircle,
  BadgeCheck,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Pencil,
  X,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useAdminProfile } from "@/lib/profile/use-admin-profile"
import {
  useRightSidebar,
  useRightSidebarSummary,
} from "@/contexts/right-sidebar-context"

function toIstKey(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date)
  const y = parts.find((p) => p.type === "year")?.value ?? ""
  const m = parts.find((p) => p.type === "month")?.value ?? ""
  const d = parts.find((p) => p.type === "day")?.value ?? ""
  return `${y}-${m}-${d}`
}

function formatShortIstDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
  }).format(d)
}

function formatRelativeDayLabel(iso: string, todayKey: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  const targetKey = toIstKey(d)
  if (targetKey === todayKey) {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
      .format(d)
      .toLowerCase()
  }
  const diffDays = Math.round(
    (new Date(`${targetKey}T00:00:00Z`).getTime() -
      new Date(`${todayKey}T00:00:00Z`).getTime()) /
      86_400_000
  )
  if (diffDays === 1) return "Tomorrow"
  if (diffDays > 1) return `in ${diffDays}d`
  return `${Math.abs(diffDays)}d ago`
}

interface SidebarContentProps {
  onNavigate?: () => void
  onCloseDrawer?: () => void
}

function SmokedSidebarContent({ onNavigate, onCloseDrawer }: SidebarContentProps) {
  const { profile } = useAdminProfile()
  const summary = useRightSidebarSummary(true)

  const todayKey = React.useMemo(() => toIstKey(new Date()), [])
  const [selectedKey, setSelectedKey] = React.useState(todayKey)
  const [viewDate, setViewDate] = React.useState(() => {
    const [y, m] = todayKey.split("-").map(Number)
    return new Date(y, (m || 1) - 1, 1)
  })

  const initials = (profile.name || "Owner")
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()

  const monthLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(viewDate)

  const calendarDays = React.useMemo(() => {
    const year = viewDate.getFullYear()
    const month = viewDate.getMonth()
    const firstDay = new Date(year, month, 1)
    const startWeekday = firstDay.getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const prevDays = new Date(year, month, 0).getDate()

    const cells: { key: string; day: number; inMonth: boolean }[] = []

    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = prevDays - i
      const dt = new Date(year, month - 1, d)
      const k = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`
      cells.push({ key: k, day: d, inMonth: false })
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const k = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`
      cells.push({ key: k, day: d, inMonth: true })
    }

    const totalCells = startWeekday + daysInMonth > 35 ? 42 : 35
    while (cells.length < totalCells) {
      const offset = cells.length - (startWeekday + daysInMonth) + 1
      const dt = new Date(year, month + 1, offset)
      const k = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(offset).padStart(2, "0")}`
      cells.push({ key: k, day: offset, inMonth: false })
    }

    return cells
  }, [viewDate])

  const selectedSummary = summary?.calendarByDate?.[selectedKey]
  const selectedLabel =
    selectedKey === todayKey
      ? "Today"
      : formatShortIstDate(`${selectedKey}T12:00:00+05:30`)

  return (
    <div className="flex h-full flex-col justify-between gap-3 p-4 overflow-y-auto custom-scrollbar">
      <div className="space-y-3">
        {/* 1. Counselor / Admin Profile */}
        <div className="flex items-center justify-between gap-2.5 pt-0.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative h-10 w-10 shrink-0 rounded-full bg-gradient-to-br from-[#5C666F] to-[#3B4249] border border-white/25 flex items-center justify-center text-[13px] font-bold text-white shadow-sm">
              {initials}
              <span
                aria-hidden="true"
                className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#59AD58] ring-2 ring-[#45413B]"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <p className="text-[13.5px] font-semibold text-white truncate">
                  {profile.name}
                </p>
                <BadgeCheck
                  className="h-3.5 w-3.5 text-[#E99445] shrink-0"
                  aria-hidden="true"
                />
              </div>
              <p className="text-[11px] text-white/65 truncate">
                {profile.role || "Owner"} · {profile.company || "Pathway"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              href="/settings"
              onClick={onNavigate}
              aria-label="Edit profile and settings"
              className="h-7 w-7 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white/80 hover:text-white transition-colors"
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
            </Link>
            {onCloseDrawer && (
              <button
                type="button"
                onClick={onCloseDrawer}
                aria-label="Close summary panel"
                className="h-7 w-7 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white/80 hover:text-white transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* 2. Compact 3-Stat Smoked Liquid Box */}
        <div className="glass-card-dark rounded-[20px] grid grid-cols-3 divide-x divide-white/15 py-3">
          <Link
            href="/leads"
            onClick={onNavigate}
            className="flex flex-col items-center justify-center px-2 hover:bg-white/10 rounded-l-[16px] transition-colors"
          >
            <span className="font-display text-[19px] font-bold text-white tabular-nums leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]">
              {summary ? summary.activeLeadsCount : "—"}
            </span>
            <span className="text-[10.5px] font-medium text-white/75 mt-0.5 whitespace-nowrap">
              Active Leads
            </span>
          </Link>

          <Link
            href="/tasks"
            onClick={onNavigate}
            className="flex flex-col items-center justify-center px-2 hover:bg-white/10 transition-colors"
          >
            <span className="font-display text-[19px] font-bold text-white tabular-nums leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]">
              {summary ? summary.followUpsCount : "—"}
            </span>
            <span className="text-[10.5px] font-medium text-white/75 mt-0.5 whitespace-nowrap">
              Follow-ups
            </span>
          </Link>

          <Link
            href="/applications"
            onClick={onNavigate}
            className="flex flex-col items-center justify-center px-2 hover:bg-white/10 rounded-r-[16px] transition-colors"
          >
            <span className="font-display text-[19px] font-bold text-white tabular-nums leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]">
              {summary ? summary.visasAppsCount : "—"}
            </span>
            <span className="text-[10.5px] font-medium text-white/75 mt-0.5 whitespace-nowrap">
              Open Apps
            </span>
          </Link>
        </div>

        {/* 3. Liquid Smoked-Glass Calendar */}
        <div className="glass-card-dark rounded-[24px] p-3.5 overflow-hidden">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-display text-[13px] font-bold text-white tracking-tight truncate">
                {monthLabel}
              </span>
              {selectedKey !== todayKey && (
                <button
                  type="button"
                  onClick={() => {
                    const [y, m] = todayKey.split("-").map(Number)
                    setViewDate(new Date(y, (m || 1) - 1, 1))
                    setSelectedKey(todayKey)
                  }}
                  className="glass-pill-dark px-2 py-0.5 rounded-full text-[9.5px] font-semibold text-white/90 hover:text-white cursor-pointer transition-colors shrink-0"
                >
                  Today
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() =>
                  setViewDate(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                  )
                }
                className="glass-pill-dark h-6 w-6 rounded-full flex items-center justify-center text-white/85 hover:text-white hover:bg-white/20 cursor-pointer transition-all"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() =>
                  setViewDate(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                  )
                }
                className="glass-pill-dark h-6 w-6 rounded-full flex items-center justify-center text-white/85 hover:text-white hover:bg-white/20 cursor-pointer transition-all"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-y-1 text-center text-[10px] font-semibold tracking-[0.03em] text-white/50 mb-1.5">
            <span>Su</span>
            <span>Mo</span>
            <span>Tu</span>
            <span>We</span>
            <span>Th</span>
            <span>Fr</span>
            <span>Sa</span>
          </div>

          <div className="grid grid-cols-7 gap-y-1.5 place-items-center">
            {calendarDays.map((cell) => {
              const info = summary?.calendarByDate?.[cell.key]
              const isToday = cell.key === todayKey
              const isSelected = cell.key === selectedKey
              const hasPink = (info?.pinkCount ?? 0) > 0
              const hasOrange = (info?.orangeCount ?? 0) > 0
              const hasGreen = (info?.greenCount ?? 0) > 0

              let badgeClass = ""
              if (isToday) {
                badgeClass =
                  "bg-white text-[#33312E] font-bold ring-2 ring-[#E99445] shadow-[0_0_14px_rgba(233,148,69,0.55),inset_0_1px_0_rgba(255,255,255,0.9)]"
              } else if (hasPink) {
                badgeClass =
                  "bg-gradient-to-br from-[#DA5C8C] to-[#B63868] text-white font-semibold border border-white/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_2px_8px_rgba(200,73,121,0.35)]"
              } else if (hasOrange) {
                badgeClass =
                  "bg-gradient-to-br from-[#F2A45A] to-[#D97D2E] text-white font-semibold border border-white/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_2px_8px_rgba(233,148,69,0.35)]"
              } else if (hasGreen) {
                badgeClass =
                  "bg-gradient-to-br from-[#6BC06A] to-[#479646] text-white font-semibold border border-white/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_2px_8px_rgba(89,173,88,0.32)]"
              } else if (isSelected) {
                badgeClass =
                  "glass-pill-dark text-white font-semibold ring-1 ring-white/40"
              }

              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => setSelectedKey(cell.key)}
                  className={cn(
                    "size-6 rounded-full text-[11px] flex items-center justify-center tabular-nums transition-all cursor-pointer",
                    badgeClass ||
                      (cell.inMonth
                        ? "text-white/95 hover:bg-white/15 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]"
                        : "text-white/25 hover:bg-white/10")
                  )}
                >
                  {cell.day}
                </button>
              )
            })}
          </div>

          <div className="mt-3 pt-2.5 border-t border-white/12 space-y-2 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="glass-pill-dark px-2 py-0.5 rounded-full text-[10px] font-semibold text-white/90 shrink-0">
                {selectedLabel}
              </span>
              <span className="text-white/85 font-medium truncate">
                {selectedSummary?.summaryText || "No scheduled events"}
              </span>
            </div>

            {selectedSummary?.events && selectedSummary.events.length > 0 && (
              <div className="space-y-1">
                {selectedSummary.events.slice(0, 3).map((ev, idx) => (
                  <Link
                    key={`${ev.href}-${idx}`}
                    href={ev.href}
                    onClick={onNavigate}
                    className="flex items-center justify-between gap-2 rounded-[10px] bg-white/8 hover:bg-white/16 border border-white/10 px-2.5 py-1.5 text-[11px] text-white/92 transition-colors"
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "h-1.5 w-1.5 rounded-full shrink-0",
                          ev.tone === "pink"
                            ? "bg-[#E26A99]"
                            : ev.tone === "green"
                              ? "bg-[#6BC06A]"
                              : "bg-[#F2A45A]"
                        )}
                      />
                      <span className="truncate">{ev.label}</span>
                    </span>
                    <ChevronRight className="h-3 w-3 text-white/60 shrink-0" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 4. Upcoming Deadlines / Sessions */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-0.5">
            <h3 className="text-[12.5px] font-semibold text-white">
              Upcoming Sessions &amp; Deadlines
            </h3>
            <Link
              href="/appointments"
              onClick={onNavigate}
              className="text-[11px] text-white/60 hover:text-white transition-colors"
            >
              View all
            </Link>
          </div>

          {!summary || summary.upcomingItems.length === 0 ? (
            <div className="glass-card-dark rounded-[16px] p-3 text-[11.5px] text-white/60">
              No upcoming sessions or intake deadlines.
            </div>
          ) : (
            <div className="space-y-2">
              {summary.upcomingItems.slice(0, 2).map((item) => {
                const init = item.personName
                  .split(/\s+/)
                  .map((p) => p[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()
                return (
                  <Link
                    key={item.id}
                    href="/appointments"
                    onClick={onNavigate}
                    className="glass-card-dark rounded-[16px] p-2.5 flex items-center justify-between gap-2.5 hover:border-white/30 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="h-8 w-8 rounded-full bg-white/12 border border-white/15 flex items-center justify-center text-[11px] font-bold text-[#E99445] shrink-0">
                        {init}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "px-1.5 py-0.5 rounded-[5px] text-[9.5px] font-semibold",
                              item.status === "Deadline"
                                ? "bg-[#C84979]/25 text-[#FFB3CE]"
                                : "bg-[#E99445]/25 text-[#FFC894]"
                            )}
                          >
                            {item.status}
                          </span>
                          <p className="text-[12px] font-semibold text-white truncate">
                            {item.personName}
                          </p>
                        </div>
                        <p className="text-[10.5px] text-white/60 truncate mt-0.5">
                          {item.type}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p className="text-[11px] font-semibold text-white tabular-nums">
                        {formatShortIstDate(item.scheduledAt)}
                      </p>
                      <p className="text-[10px] text-white/55 tabular-nums">
                        {formatRelativeDayLabel(item.scheduledAt, todayKey)}
                      </p>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </div>

        {/* 5. Notifications / Follow-up Alerts */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-0.5">
            <h3 className="text-[12.5px] font-semibold text-white">
              Follow-up Alerts
            </h3>
            <Link
              href="/tasks"
              onClick={onNavigate}
              className="text-[11px] text-white/60 hover:text-white transition-colors"
            >
              View all
            </Link>
          </div>

          {!summary || summary.alerts.length === 0 ? (
            <div className="glass-card-dark rounded-[16px] p-3 text-[11.5px] text-white/60">
              All pending follow-ups and alerts are cleared.
            </div>
          ) : (
            <div className="space-y-2">
              {summary.alerts.slice(0, 2).map((alert) => (
                <Link
                  key={alert.id}
                  href={alert.href}
                  onClick={onNavigate}
                  className="glass-card-dark rounded-[16px] p-2.5 flex items-start justify-between gap-2.5 hover:border-white/30 transition-colors"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="h-7 w-7 rounded-[9px] bg-[#E99445]/18 border border-[#E99445]/30 flex items-center justify-center text-[#E99445] shrink-0 mt-0.5">
                      {alert.kind === "payment" ? (
                        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : alert.kind === "document" ? (
                        <CalendarIcon className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11.5px] font-semibold text-white truncate">
                        {alert.title}
                      </p>
                      <p className="text-[10.5px] text-white/60 truncate mt-0.5">
                        {alert.subtitle}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] text-white/55 tabular-nums whitespace-nowrap shrink-0 mt-0.5">
                    {alert.timestamp}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function InlineMobileSummaryPanel() {
  return (
    <section
      aria-label="Live calendar and follow-up summary"
      className="xl:hidden glass-sidebar-dark rounded-[22px] overflow-hidden"
    >
      <SmokedSidebarContent />
    </section>
  )
}

export function RightSummarySidebar() {
  const pathname = usePathname()
  const { drawerOpen, setDrawerOpen } = useRightSidebar()
  const [mounted, setMounted] = React.useState(false)
  const isDashboard = pathname === "/"

  React.useEffect(() => {
    setMounted(true)
  }, [])

  React.useEffect(() => {
    if (!drawerOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [drawerOpen, setDrawerOpen])

  return (
    <>
      {/* Inline Right Smoked-Glass Sidebar inside .glass-shell on Dashboard (xl+) */}
      {isDashboard && (
        <aside
          aria-label="CRM live summary panel"
          className="hidden xl:flex flex-col shrink-0 xl:w-[300px] 2xl:w-[328px] glass-sidebar-dark relative z-[2]"
        >
          <SmokedSidebarContent />
        </aside>
      )}

      {/* Slide-over drawer for <xl on Dashboard or on any inner CRM route */}
      {drawerOpen &&
        mounted &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex justify-end bg-[#2B241D]/20 backdrop-blur-[2px]"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setDrawerOpen(false)
            }}
          >
            <aside
              role="dialog"
              aria-modal="true"
              aria-label="CRM live summary panel"
              className="w-full max-w-[332px] h-full glass-sidebar-dark shadow-2xl"
            >
              <SmokedSidebarContent
                onNavigate={() => setDrawerOpen(false)}
                onCloseDrawer={() => setDrawerOpen(false)}
              />
            </aside>
          </div>,
          document.body
        )}
    </>
  )
}
