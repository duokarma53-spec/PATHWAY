"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  MapPin,
  Plus,
  Search,
  Trash2,
  User,
} from "lucide-react"
import type { Appointment } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import {
  getCachedAuthUser,
  getCachedQuery,
  invalidateCachePrefix,
  setCachedQuery,
} from "@/lib/cache/crm-cache"
import { APPOINTMENT_TYPES } from "@/components/forms/appointment-form-modal"

const AppointmentFormModal = dynamic(
  () =>
    import("@/components/forms/appointment-form-modal").then((m) => m.AppointmentFormModal),
  { ssr: false }
)
import {
  ListPagination,
  SortableHead,
  SortState,
  toggleSort,
} from "@/components/ui/data-table-controls"
import { formatIstDate, formatIstTime, toIstDateKey, toIstTime24 } from "@/lib/date-time"
import {
  PwButton,
  PwDrawer,
  PwEmptyState,
  PwErrorState,
  PwInput,
  PwSelect,
  PwStatusBadge,
  PwTableSkeleton,
  PwTabs,
  pwToast,
} from "@/components/design-system"

function normalizeAppointmentType(raw?: string | null): Appointment["type"] {
  const value = (raw || "").trim().toLowerCase()
  if (value.includes("follow")) return "Follow-up"
  if (value.includes("university") || value.includes("shortlist")) return "University counselling"
  if (value.includes("visa")) return "Visa counselling"
  if (value.includes("document")) return "Document review"
  if (value.includes("parent")) return "Parent meeting"
  return "Initial counselling"
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapDbAppointment(row: any): Appointment {
  const dtIso = row.scheduled_at || new Date().toISOString()
  const studentName = row.students
    ? `${row.students.first_name || ""} ${row.students.last_name || ""}`.trim()
    : row.leads?.full_name || row.notes?.split(" — ")[0] || "Prospective Student"

  return {
    id: row.id,
    studentId: row.student_id || row.lead_id || "",
    studentName,
    counsellor: row.profiles?.full_name || "Owner",
    type: normalizeAppointmentType(row.appointment_type),
    date: toIstDateKey(dtIso),
    time: toIstTime24(dtIso),
    duration: `${row.duration_minutes || 45} mins`,
    mode: (row.mode as Appointment["mode"]) || "Office In-Person",
    status:
      row.status === "completed"
        ? "Completed"
        : row.status === "cancelled"
        ? "Cancelled"
        : row.status === "no_show"
        ? "No-Show"
        : "Scheduled",
    notes: row.notes || "",
  }
}

function parseDateKeyLocal(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

function formatDateKeyLocal(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, "0")
  const d = String(date.getDate()).padStart(2, "0")
  return `${y}-${m}-${d}`
}

function addDaysToKey(dateKey: string, delta: number): string {
  const dt = parseDateKeyLocal(dateKey)
  dt.setDate(dt.getDate() + delta)
  return formatDateKeyLocal(dt)
}

function startOfWeekMonday(dateKey: string): string {
  const dt = parseDateKeyLocal(dateKey)
  const day = dt.getDay() // 0 = Sun, 1 = Mon
  const diff = day === 0 ? -6 : 1 - day
  dt.setDate(dt.getDate() + diff)
  return formatDateKeyLocal(dt)
}

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

type ViewMode = "list" | "week" | "month"
type AptSortKey = "studentName" | "type" | "date" | "counsellor" | "mode" | "status"
const PAGE_SIZE = 25

const APPT_LIST_COLUMNS =
  "id, student_id, lead_id, counsellor_id, appointment_type, scheduled_at, duration_minutes, mode, status, notes, profiles(full_name), students(first_name, last_name), leads(full_name)"

export function AppointmentsClientView() {
  const todayKey = toIstDateKey(new Date())

  const [appointments, setAppointments] = React.useState<Appointment[]>([])
  const [loading, setLoading] = React.useState(true)
  const [fetchError, setFetchError] = React.useState<string | null>(null)

  const [viewMode, setViewMode] = React.useState<ViewMode>("list")
  const [cursorDate, setCursorDate] = React.useState<string>(todayKey)
  const [selectedApt, setSelectedApt] = React.useState<Appointment | null>(null)

  const [search, setSearch] = React.useState("")
  const [debouncedSearch, setDebouncedSearch] = React.useState("")
  const [typeFilter, setTypeFilter] = React.useState("ALL")
  const [statusFilter, setStatusFilter] = React.useState("ALL")
  const [sort, setSort] = React.useState<SortState<AptSortKey>>({
    key: "date",
    direction: "asc",
  })
  const [page, setPage] = React.useState(1)
  const [showAddModal, setShowAddModal] = React.useState(false)

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(t)
  }, [search])

  const fetchAppointments = React.useCallback(async (force = false) => {
    setFetchError(null)
    try {
      const user = await getCachedAuthUser()
      if (!force) {
        const cached = getCachedQuery<Appointment[]>("appointments:list")
        if (cached) {
          setAppointments(cached.data)
          setLoading(false)
          if (!cached.isStale) return
        }
      }

      const supabase = createClient()
      const { data, error } = await supabase
        .from("appointments")
        .select(APPT_LIST_COLUMNS)
        .order("scheduled_at", { ascending: true })
        .limit(300)
      if (error) {
        setFetchError(error.message)
        return
      }
      if (data) {
        const mapped = data.map(mapDbAppointment)
        setAppointments(mapped)
        setSelectedApt((curr) => (curr ? mapped.find((m) => m.id === curr.id) || curr : null))
        if (user?.id) {
          setCachedQuery("appointments:list", mapped, user.id)
        }
      }
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : "Failed to load appointments")
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchAppointments()
    const supabase = createClient()
    const refresh = () => {
      invalidateCachePrefix("appointments:")
      invalidateCachePrefix("today:")
      fetchAppointments(true)
    }
    const channel = supabase
      .channel("appointments-live-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "appointments" }, refresh)
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchAppointments])

  React.useEffect(() => {
    setPage(1)
  }, [debouncedSearch, typeFilter, statusFilter, sort])

  const hasActiveFilters = search !== "" || typeFilter !== "ALL" || statusFilter !== "ALL"
  const clearFilters = () => {
    setSearch("")
    setDebouncedSearch("")
    setTypeFilter("ALL")
    setStatusFilter("ALL")
  }

  const filteredAppts = React.useMemo(() => {
    const q = debouncedSearch.toLowerCase().trim()
    const list = appointments.filter((apt) => {
      const matchSearch =
        !q ||
        apt.studentName.toLowerCase().includes(q) ||
        apt.counsellor.toLowerCase().includes(q) ||
        (apt.notes || "").toLowerCase().includes(q)
      const matchType = typeFilter === "ALL" || apt.type.toLowerCase() === typeFilter.toLowerCase()
      const matchStatus = statusFilter === "ALL" || apt.status === statusFilter
      return matchSearch && matchType && matchStatus
    })

    const mult = sort.direction === "asc" ? 1 : -1
    return [...list].sort((a, b) => {
      switch (sort.key) {
        case "studentName":
          return a.studentName.localeCompare(b.studentName) * mult
        case "type":
          return a.type.localeCompare(b.type) * mult
        case "counsellor":
          return a.counsellor.localeCompare(b.counsellor) * mult
        case "mode":
          return a.mode.localeCompare(b.mode) * mult
        case "status":
          return a.status.localeCompare(b.status) * mult
        case "date":
        default:
          return `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`) * mult
      }
    })
  }, [appointments, debouncedSearch, typeFilter, statusFilter, sort])

  const pagedAppts = React.useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filteredAppts.slice(start, start + PAGE_SIZE)
  }, [filteredAppts, page])

  const apptsByDate = React.useMemo(() => {
    const map = new Map<string, Appointment[]>()
    for (const apt of filteredAppts) {
      const list = map.get(apt.date) || []
      list.push(apt)
      map.set(apt.date, list)
    }
    for (const [, list] of map) {
      list.sort((a, b) => a.time.localeCompare(b.time))
    }
    return map
  }, [filteredAppts])

  // Week grid days (Mon - Sun)
  const weekDays = React.useMemo(() => {
    const start = startOfWeekMonday(cursorDate)
    return Array.from({ length: 7 }, (_, idx) => {
      const key = addDaysToKey(start, idx)
      const dt = parseDateKeyLocal(key)
      return {
        key,
        weekday: WEEKDAY_LABELS[idx],
        dayNum: dt.getDate(),
        monthShort: dt.toLocaleDateString("en-GB", { month: "short" }),
      }
    })
  }, [cursorDate])

  // Month grid cells (6 rows x 7 cols = 42 days, Monday start)
  const monthMeta = React.useMemo(() => {
    const cur = parseDateKeyLocal(cursorDate)
    const year = cur.getFullYear()
    const month = cur.getMonth()
    const firstOfMonthKey = formatDateKeyLocal(new Date(year, month, 1))
    const gridStart = startOfWeekMonday(firstOfMonthKey)
    const days = Array.from({ length: 42 }, (_, idx) => {
      const key = addDaysToKey(gridStart, idx)
      const dt = parseDateKeyLocal(key)
      return {
        key,
        dayNum: dt.getDate(),
        inCurrentMonth: dt.getMonth() === month,
      }
    })
    const label = new Date(year, month, 1).toLocaleDateString("en-GB", {
      month: "long",
      year: "numeric",
    })
    return { label, days }
  }, [cursorDate])

  const shiftPeriod = (direction: -1 | 1) => {
    if (viewMode === "week") {
      setCursorDate((prev) => addDaysToKey(prev, direction * 7))
      return
    }
    const dt = parseDateKeyLocal(cursorDate)
    dt.setMonth(dt.getMonth() + direction)
    setCursorDate(formatDateKeyLocal(dt))
  }

  const handleStatusChange = async (id: string, newStatus: Appointment["status"]) => {
    const dbStatus =
      newStatus === "Completed"
        ? "completed"
        : newStatus === "Cancelled"
        ? "cancelled"
        : newStatus === "No-Show"
        ? "no_show"
        : "scheduled"
    const supabase = createClient()
    const { error } = await supabase.from("appointments").update({ status: dbStatus }).eq("id", id)
    if (error) {
      pwToast.error("Failed to update status", error.message)
      return
    }
    setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, status: newStatus } : a)))
    setSelectedApt((curr) => (curr?.id === id ? { ...curr, status: newStatus } : curr))
    pwToast.success(`Appointment status updated to ${newStatus}`)
  }

  const handleDeleteAppointment = async (id: string, name: string) => {
    if (!window.confirm(`Delete this appointment for "${name}"?`)) return
    const supabase = createClient()
    const { error } = await supabase.from("appointments").delete().eq("id", id)
    if (error) {
      pwToast.error("Failed to delete appointment", error.message)
      return
    }
    setAppointments((prev) => prev.filter((a) => a.id !== id))
    if (selectedApt?.id === id) setSelectedApt(null)
    pwToast.success("Appointment deleted")
  }

  const handleExportCSV = () => {
    const headers = ["Student / Lead", "Type", "Date (IST)", "Time (IST)", "Mode", "Counsellor", "Status"]
    const rows = filteredAppts.map((a) => [
      `"${a.studentName}"`,
      `"${a.type}"`,
      formatIstDate(a.date),
      formatIstTime(a.time),
      `"${a.mode}"`,
      `"${a.counsellor}"`,
      a.status,
    ])
    const link = document.createElement("a")
    link.setAttribute(
      "href",
      encodeURI(
        "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
      )
    )
    link.setAttribute("download", `pathway_appointments_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    pwToast.success(`Exported ${filteredAppts.length} appointments`)
  }

  const viewTabs: { value: ViewMode; label: string }[] = [
    { value: "list", label: "List View" },
    { value: "week", label: "Week Calendar" },
    { value: "month", label: "Month Calendar" },
  ]

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)]">
            Appointments
          </h1>
          <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-0.5">
            Schedule counselling sessions, university reviews, and visa preparation.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <PwTabs
            ariaLabel="Appointment views"
            items={viewTabs}
            value={viewMode}
            onValueChange={(v) => setViewMode(v)}
          />
          <PwButton type="button" variant="secondary" size="sm" onClick={handleExportCSV}>
            <Download className="h-4 w-4" /> Export CSV
          </PwButton>
          <PwButton type="button" variant="primary" size="sm" onClick={() => setShowAddModal(true)}>
            <Plus className="h-4 w-4" /> Book Session
          </PwButton>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="pw-liquid-card-opaque pw-liquid-no-lift p-4">
        <span className="pw-liquid-sheen" aria-hidden="true" />
        <div className="relative z-[3] flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="flex-1 min-w-0">
            <PwInput
              aria-label="Search appointments"
              placeholder="Search by student, counsellor, or notes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <div className="w-full sm:w-48">
              <PwSelect
                aria-label="Filter by session type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="ALL">All Session Types</option>
                {APPOINTMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </PwSelect>
            </div>

            <div className="w-full sm:w-40">
              <PwSelect
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                <option value="Scheduled">Scheduled</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
                <option value="No-Show">No-Show</option>
              </PwSelect>
            </div>

            {hasActiveFilters && (
              <PwButton type="button" variant="ghost" size="sm" onClick={clearFilters}>
                Clear filters
              </PwButton>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <PwTableSkeleton rows={7} columns={6} />
      ) : fetchError ? (
        <PwErrorState
          title="Could not load appointments"
          message={fetchError}
          onRetry={fetchAppointments}
        />
      ) : appointments.length === 0 ? (
        <PwEmptyState
          icon={CalendarIcon}
          title="No appointments scheduled yet"
          description="Book a student counselling or visa consultation session."
          actionLabel="Book Session"
          onAction={() => setShowAddModal(true)}
        />
      ) : filteredAppts.length === 0 ? (
        <PwEmptyState
          icon={Search}
          title="No appointments match your filters"
          description="Clear active filters or search query to view scheduled sessions."
          actionLabel="Clear filters"
          onAction={clearFilters}
        />
      ) : viewMode === "list" ? (
        <div className="pw-liquid-card-opaque pw-liquid-no-lift overflow-hidden">
          <span className="pw-liquid-sheen" aria-hidden="true" />
          <div className="relative z-[3]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[14px] tabular-nums">
              <thead>
                <tr className="border-b border-[rgba(246,215,176,0.14)] bg-[rgba(20,13,10,0.52)]">
                  <SortableHead
                    label="Student / Lead"
                    active={sort.key === "studentName"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "studentName"))}
                    className="pl-5"
                  />
                  <SortableHead
                    label="Type"
                    active={sort.key === "type"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "type"))}
                  />
                  <SortableHead
                    label="Date & Time (IST)"
                    active={sort.key === "date"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "date"))}
                  />
                  <SortableHead
                    label="Counsellor"
                    active={sort.key === "counsellor"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "counsellor"))}
                  />
                  <SortableHead
                    label="Mode"
                    active={sort.key === "mode"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "mode"))}
                  />
                  <SortableHead
                    label="Status"
                    active={sort.key === "status"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "status"))}
                  />
                  <th className="py-3 px-5 text-right text-[12px] font-semibold text-[var(--pw-ink-muted)]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(246,215,176,0.1)]">
                {pagedAppts.map((apt) => (
                  <tr
                    key={apt.id}
                    onClick={() => setSelectedApt(apt)}
                    className="hover:bg-[rgba(246,215,176,0.06)] cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-5 font-semibold text-[var(--pw-ink)]">
                      <span>{apt.studentName}</span>
                      {apt.notes && (
                        <p className="text-[12px] font-normal text-[var(--pw-ink-muted)] truncate max-w-[240px]">
                          {apt.notes}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-[13px] text-[var(--pw-ink)] whitespace-nowrap">
                      {apt.type}
                    </td>
                    <td className="py-3.5 px-3 text-[13px] text-[var(--pw-ink)] whitespace-nowrap">
                      {formatIstDate(apt.date)} • {formatIstTime(apt.time)}
                    </td>
                    <td className="py-3.5 px-3 text-[13px] text-[var(--pw-ink)] whitespace-nowrap">
                      {apt.counsellor}
                    </td>
                    <td className="py-3.5 px-3 text-[12px] text-[var(--pw-ink-secondary)] whitespace-nowrap">
                      {apt.mode}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <PwStatusBadge status={apt.status} />
                    </td>
                    <td
                      className="py-3.5 px-5 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-2">
                        <div className="w-32">
                          <PwSelect
                            aria-label={`Appointment status for ${apt.studentName}`}
                            value={apt.status}
                            onChange={(e) =>
                              handleStatusChange(apt.id, e.target.value as Appointment["status"])
                            }
                            className="h-8 text-[12px]"
                          >
                            <option value="Scheduled">Scheduled</option>
                            <option value="Completed">Completed</option>
                            <option value="Cancelled">Cancelled</option>
                            <option value="No-Show">No Show</option>
                          </PwSelect>
                        </div>
                        <PwButton
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => handleDeleteAppointment(apt.id, apt.studentName)}
                          title="Delete Appointment"
                          aria-label={`Delete appointment for ${apt.studentName}`}
                        >
                          <Trash2 className="h-4 w-4 text-[var(--pw-danger)]" />
                        </PwButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ListPagination
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={filteredAppts.length}
            onPageChange={setPage}
          />
          </div>
        </div>
      ) : (
        /* Week & Month Calendar Container */
        <div className="pw-liquid-card-opaque pw-liquid-no-lift overflow-hidden">
          <span className="pw-liquid-sheen" aria-hidden="true" />
          <div className="relative z-[3]">
          {/* Calendar Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[rgba(246,215,176,0.14)] bg-[rgba(20,13,10,0.52)]">
            <div className="flex items-center gap-2">
              <PwButton
                type="button"
                variant="secondary"
                size="icon"
                onClick={() => shiftPeriod(-1)}
                aria-label={viewMode === "week" ? "Previous week" : "Previous month"}
              >
                <ChevronLeft className="h-4 w-4" />
              </PwButton>
              <PwButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setCursorDate(todayKey)}
              >
                Today
              </PwButton>
              <PwButton
                type="button"
                variant="secondary"
                size="icon"
                onClick={() => shiftPeriod(1)}
                aria-label={viewMode === "week" ? "Next week" : "Next month"}
              >
                <ChevronRight className="h-4 w-4" />
              </PwButton>
            </div>

            <h2 className="text-[16px] font-bold text-[var(--pw-ink)] tabular-nums">
              {viewMode === "week"
                ? `${formatIstDate(weekDays[0].key)} – ${formatIstDate(weekDays[6].key)}`
                : monthMeta.label}
            </h2>
          </div>

          {viewMode === "week" ? (
            <div className="grid grid-cols-1 md:grid-cols-7 divide-y md:divide-y-0 md:divide-x divide-[var(--pw-border)]">
              {weekDays.map((day) => {
                const dayItems = apptsByDate.get(day.key) || []
                const isToday = day.key === todayKey
                return (
                  <div
                    key={day.key}
                    className={`min-h-[240px] flex flex-col p-3 ${
                      isToday ? "bg-[var(--pw-orange-soft)]/35" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-[var(--pw-border)]">
                      <span className="text-[12px] font-semibold text-[var(--pw-ink-secondary)]">
                        {day.weekday}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-bold tabular-nums ${
                          isToday
                            ? "bg-[var(--pw-orange)] text-[var(--pw-orange-ink)]"
                            : "text-[var(--pw-ink)]"
                        }`}
                      >
                        {day.dayNum} {day.monthShort}
                      </span>
                    </div>

                    <div className="space-y-2 flex-1">
                      {dayItems.length === 0 ? (
                        <p className="text-[11px] text-[var(--pw-ink-muted)] py-4 text-center">
                          No sessions
                        </p>
                      ) : (
                        dayItems.map((apt) => (
                          <button
                            key={apt.id}
                            type="button"
                            onClick={() => setSelectedApt(apt)}
                            className="w-full text-left pw-liquid-well hover:border-[rgba(246,215,176,0.34)] p-2.5 transition-colors space-y-1 cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-bold text-[var(--pw-ink)] tabular-nums">
                                {formatIstTime(apt.time)}
                              </span>
                              <PwStatusBadge status={apt.status} className="text-[10px] px-1.5 py-0" />
                            </div>
                            <p className="text-[12px] font-semibold text-[var(--pw-ink)] truncate">
                              {apt.studentName}
                            </p>
                            <p className="text-[11px] text-[var(--pw-ink-muted)] truncate">
                              {apt.type}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div>
              <div className="hidden md:grid grid-cols-7 border-b border-[rgba(246,215,176,0.14)] bg-[rgba(20,13,10,0.52)]">
                {WEEKDAY_LABELS.map((w) => (
                  <div
                    key={w}
                    className="py-2.5 px-3 text-[12px] font-semibold text-[var(--pw-ink-muted)] text-center"
                  >
                    {w}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-7">
                {monthMeta.days.map((cell) => {
                  const dayItems = apptsByDate.get(cell.key) || []
                  const isToday = cell.key === todayKey
                  return (
                    <div
                      key={cell.key}
                      className={`min-h-[116px] border-b border-r border-[var(--pw-border)] p-2 flex flex-col gap-1.5 ${
                        !cell.inCurrentMonth ? "bg-[var(--pw-surface-subtle)]/70" : ""
                      } ${isToday ? "bg-[var(--pw-orange-soft)]/35" : ""}`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[12px] font-bold tabular-nums ${
                            isToday
                              ? "bg-[var(--pw-orange)] text-[var(--pw-orange-ink)]"
                              : cell.inCurrentMonth
                              ? "text-[var(--pw-ink)]"
                              : "text-[var(--pw-ink-muted)]"
                          }`}
                        >
                          {cell.dayNum}
                        </span>
                        {dayItems.length > 0 && (
                          <span className="text-[10px] font-medium text-[var(--pw-ink-muted)] tabular-nums">
                            {dayItems.length}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        {dayItems.slice(0, 3).map((apt) => (
                          <button
                            key={apt.id}
                            type="button"
                            onClick={() => setSelectedApt(apt)}
                            className="w-full text-left rounded-[10px] border border-[rgba(246,215,176,0.18)] bg-[rgba(14,8,5,0.72)] hover:border-[#F4A261] px-2 py-1 text-[11px] truncate cursor-pointer flex items-center gap-1"
                          >
                            <span className="font-semibold text-[var(--pw-ink)] tabular-nums shrink-0">
                              {formatIstTime(apt.time)}
                            </span>
                            <span className="truncate text-[var(--pw-ink-secondary)]">
                              {apt.studentName}
                            </span>
                          </button>
                        ))}
                        {dayItems.length > 3 && (
                          <button
                            type="button"
                            onClick={() => {
                              setCursorDate(cell.key)
                              setViewMode("week")
                            }}
                            className="w-full text-left px-1 text-[11px] font-semibold text-[var(--pw-ink)] hover:underline cursor-pointer"
                          >
                            +{dayItems.length - 3} more
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
          </div>
        </div>
      )}

      {/* Appointment Detail Drawer */}
      <PwDrawer
        open={Boolean(selectedApt)}
        onOpenChange={(open) => {
          if (!open) setSelectedApt(null)
        }}
        title={selectedApt ? selectedApt.studentName : ""}
        description={selectedApt ? selectedApt.type : undefined}
        width="sm"
        footer={
          selectedApt ? (
            <div className="flex items-center justify-between gap-2 w-full">
              <PwButton
                variant="danger"
                size="sm"
                onClick={() => handleDeleteAppointment(selectedApt.id, selectedApt.studentName)}
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </PwButton>
              <PwButton variant="secondary" size="sm" onClick={() => setSelectedApt(null)}>
                Close
              </PwButton>
            </div>
          ) : null
        }
      >
        {selectedApt && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <PwStatusBadge status={selectedApt.status} />
              <span className="text-[12px] text-[var(--pw-ink-muted)] tabular-nums">
                {selectedApt.duration}
              </span>
            </div>

            <div className="rounded-[16px] border border-[var(--pw-border)] bg-[var(--pw-surface-subtle)] p-4 space-y-3 text-[13px]">
              <div className="flex items-center gap-2.5 text-[var(--pw-ink)]">
                <Clock className="h-4 w-4 text-[var(--pw-ink-muted)] shrink-0" />
                <span className="font-semibold tabular-nums">
                  {formatIstDate(selectedApt.date)} at {formatIstTime(selectedApt.time)} (IST)
                </span>
              </div>
              <div className="flex items-center gap-2.5 text-[var(--pw-ink-secondary)]">
                <MapPin className="h-4 w-4 text-[var(--pw-ink-muted)] shrink-0" />
                <span>{selectedApt.mode}</span>
              </div>
              <div className="flex items-center gap-2.5 text-[var(--pw-ink-secondary)]">
                <User className="h-4 w-4 text-[var(--pw-ink-muted)] shrink-0" />
                <span>Counsellor: {selectedApt.counsellor}</span>
              </div>
            </div>

            <PwSelect
              label="Session Status"
              value={selectedApt.status}
              onChange={(e) =>
                handleStatusChange(selectedApt.id, e.target.value as Appointment["status"])
              }
            >
              <option value="Scheduled">Scheduled</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
              <option value="No-Show">No Show</option>
            </PwSelect>

            {selectedApt.notes && (
              <div className="space-y-1.5">
                <p className="text-[12px] font-medium text-[var(--pw-ink-muted)]">Notes</p>
                <p className="rounded-[14px] border border-[var(--pw-border)] p-3.5 text-[13px] text-[var(--pw-ink-secondary)] whitespace-pre-wrap">
                  {selectedApt.notes}
                </p>
              </div>
            )}
          </div>
        )}
      </PwDrawer>

      {showAddModal && (
        <AppointmentFormModal
          open={showAddModal}
          onOpenChange={setShowAddModal}
          onCreated={(row) => {
            invalidateCachePrefix("appointments:")
            invalidateCachePrefix("today:")
            setAppointments((prev) => [mapDbAppointment(row), ...prev])
          }}
        />
      )}
    </div>
  )
}
