"use client"

import * as React from "react"
import { NativeSelect } from "@/components/ui/select"
import {
  Calendar as CalendarIcon,
  Plus,
  Trash2,
  Loader2,
  Search,
  Download,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { StatusBadge } from "@/components/ui/status-badge"
import { EmptyState } from "@/components/ui/empty-state"
import {
  ClearFiltersButton,
  ListPagination,
  SortableHead,
  SortState,
  toggleSort,
} from "@/components/ui/data-table-controls"
import {
  AppointmentFormModal,
  APPOINTMENT_TYPES,
} from "@/components/forms/appointment-form-modal"
import { formatIstDate, formatIstTime, toIstDateKey, toIstTime24 } from "@/lib/date-time"
import type { Appointment } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import { toast } from "sonner"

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

type AptSortKey = "studentName" | "type" | "date" | "counsellor" | "mode" | "status"
const PAGE_SIZE = 15

export function AppointmentsClientView() {
  const [appointments, setAppointments] = React.useState<Appointment[]>([])
  const [hydrated, setHydrated] = React.useState(false)
  const [search, setSearch] = React.useState("")
  const [typeFilter, setTypeFilter] = React.useState("ALL")
  const [statusFilter, setStatusFilter] = React.useState("ALL")
  const [sort, setSort] = React.useState<SortState<AptSortKey>>({
    key: "date",
    direction: "asc",
  })
  const [page, setPage] = React.useState(1)
  const [showAddModal, setShowAddModal] = React.useState(false)

  const fetchAppointments = React.useCallback(async () => {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("appointments")
        .select("*, profiles(full_name), students(first_name, last_name), leads(full_name)")
        .order("scheduled_at", { ascending: true })
      if (error) {
        toast.error("Failed to load appointments: " + error.message)
        return
      }
      if (data) {
        setAppointments(data.map(mapDbAppointment))
      }
    } finally {
      setHydrated(true)
    }
  }, [])

  React.useEffect(() => {
    fetchAppointments()
    const supabase = createClient()
    const channel = supabase
      .channel("appointments-live-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "appointments" }, () =>
        fetchAppointments()
      )
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchAppointments])

  React.useEffect(() => {
    setPage(1)
  }, [search, typeFilter, statusFilter, sort])

  const hasActiveFilters = search !== "" || typeFilter !== "ALL" || statusFilter !== "ALL"
  const clearFilters = () => {
    setSearch("")
    setTypeFilter("ALL")
    setStatusFilter("ALL")
  }

  const filteredAppts = React.useMemo(() => {
    const q = search.toLowerCase().trim()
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
  }, [appointments, search, typeFilter, statusFilter, sort])

  const pagedAppts = React.useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filteredAppts.slice(start, start + PAGE_SIZE)
  }, [filteredAppts, page])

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
      toast.error("Failed to update status: " + error.message)
      return
    }
    setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, status: newStatus } : a)))
    toast.success(`Appointment status updated to ${newStatus}`)
  }

  const handleDeleteAppointment = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete this appointment for "${name}"?`)) return
    const supabase = createClient()
    const { error } = await supabase.from("appointments").delete().eq("id", id)
    if (error) {
      toast.error("Failed to delete appointment: " + error.message)
      return
    }
    setAppointments((prev) => prev.filter((a) => a.id !== id))
    toast.success("Appointment deleted")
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
      encodeURI("data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n"))
    )
    link.setAttribute("download", `pathway_appointments_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast.success(`Exported ${filteredAppts.length} appointments`)
  }

  if (!hydrated) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--ds-accent)]" />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[var(--ds-text)]">Appointments</h1>
          <p className="text-[14px] text-[var(--ds-text-secondary)] mt-0.5">
            Schedule counselling sessions, university reviews, and visa preparation.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button type="button" variant="secondary" size="sm" onClick={handleExportCSV}>
            <Download className="h-4 w-4 mr-1.5" /> Export CSV
          </Button>
          <Button type="button" size="sm" onClick={() => setShowAddModal(true)}>
            <Plus className="h-4 w-4 mr-1.5" /> Book Session
          </Button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ds-text-secondary)]" />
            <Input
              placeholder="Search by student, counsellor or notes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <NativeSelect
              aria-label="Filter by session type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="h-9 sm:w-auto"
            >
              <option value="ALL">All Session Types</option>
              {APPOINTMENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </NativeSelect>

            <NativeSelect
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 sm:w-auto"
            >
              <option value="ALL">All Statuses</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Completed">Completed</option>
              <option value="Cancelled">Cancelled</option>
              <option value="No-Show">No-Show</option>
            </NativeSelect>

            <ClearFiltersButton visible={hasActiveFilters} onClear={clearFilters} />
          </div>
        </div>
      </div>

      {/* Appointments Table */}
      <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-[14px] tabular-nums">
            <thead>
              <tr className="border-b border-[var(--ds-border)] bg-[var(--ds-bg)]">
                <SortableHead
                  label="Student / Lead"
                  active={sort.key === "studentName"}
                  direction={sort.direction}
                  onSort={() => setSort((s) => toggleSort(s, "studentName"))}
                  className="pl-4"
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
                <th className="py-3 px-4 text-right text-[12px] font-semibold text-[var(--ds-text-secondary)]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ds-border)]">
              {appointments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-6">
                    <EmptyState
                      icon={CalendarIcon}
                      title="No appointments scheduled yet"
                      description="Book a student counselling or visa consultation session."
                      actionLabel="Book Session"
                      onAction={() => setShowAddModal(true)}
                      className="border-0"
                    />
                  </td>
                </tr>
              ) : filteredAppts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-6">
                    <EmptyState
                      icon={Search}
                      title="No appointments match your filters"
                      description="Clear your active filters or search query to view appointments."
                      actionLabel="Clear filters"
                      onAction={clearFilters}
                      className="border-0"
                    />
                  </td>
                </tr>
              ) : (
                pagedAppts.map((apt) => (
                  <tr key={apt.id} className="hover:bg-[var(--ds-bg)] transition-colors">
                    <td className="py-3 px-4 font-medium text-[var(--ds-text)]">
                      <span>{apt.studentName}</span>
                      {apt.notes && (
                        <p className="text-[12px] text-[var(--ds-text-secondary)] truncate max-w-[240px]">
                          {apt.notes}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-[12px] text-[var(--ds-text)] whitespace-nowrap">
                      {apt.type}
                    </td>
                    <td className="py-3 px-3 text-[12px] text-[var(--ds-text)] whitespace-nowrap">
                      {formatIstDate(apt.date)} • {formatIstTime(apt.time)}
                    </td>
                    <td className="py-3 px-3 text-[12px] text-[var(--ds-text)] whitespace-nowrap">
                      {apt.counsellor}
                    </td>
                    <td className="py-3 px-3 text-[12px] text-[var(--ds-text-secondary)] whitespace-nowrap">
                      {apt.mode}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <StatusBadge status={apt.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <NativeSelect
                          aria-label={`Appointment status for ${apt.studentName}`}
                          value={apt.status}
                          onChange={(e) => handleStatusChange(apt.id, e.target.value as Appointment["status"])}
                          className="h-8 text-[12px]"
                        >
                          <option value="Scheduled">Scheduled</option>
                          <option value="Completed">Completed</option>
                          <option value="Cancelled">Cancelled</option>
                          <option value="No-Show">No Show</option>
                        </NativeSelect>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          onClick={() => handleDeleteAppointment(apt.id, apt.studentName)}
                          className="h-8 w-8 text-[var(--ds-text-secondary)] hover:text-[var(--ds-danger)] hover:bg-[var(--ds-danger-subtle)]"
                          title="Delete Appointment"
                          aria-label={`Delete appointment for ${apt.studentName}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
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

      <AppointmentFormModal
        open={showAddModal}
        onOpenChange={setShowAddModal}
        onCreated={(row) => {
          setAppointments((prev) => [mapDbAppointment(row), ...prev])
        }}
      />
    </div>
  )
}
