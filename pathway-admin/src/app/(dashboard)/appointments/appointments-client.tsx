"use client"

import * as React from "react"
import { NativeSelect } from "@/components/ui/select"
import {
  Calendar as CalendarIcon,
  Video,
  Phone,
  Building2,
  Plus,
  User,
  Trash2,
  Loader2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { StatusBadge } from "@/components/ui/status-badge"
import type { Appointment } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import { toast } from "sonner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

const APPOINTMENT_TYPES = [
  "Initial counselling",
  "Follow-up",
  "University counselling",
  "Visa counselling",
  "Document review",
  "Parent meeting",
] as const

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
  const dt = row.scheduled_at ? new Date(row.scheduled_at) : new Date()
  const studentName = row.students
    ? `${row.students.first_name || ""} ${row.students.last_name || ""}`.trim()
    : row.leads?.full_name || row.notes?.split(" — ")[0] || "Prospective Student"

  const localDate = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`
  const localTime = `${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`

  return {
    id: row.id,
    studentId: row.student_id || row.lead_id || "",
    studentName,
    counsellor: row.profiles?.full_name || "Owner",
    type: normalizeAppointmentType(row.appointment_type),
    date: localDate,
    time: localTime,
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

interface PersonOption {
  value: string
  label: string
  kind: "student" | "lead"
  id: string
  name: string
}

interface OwnerOption {
  id: string
  name: string
}

export function AppointmentsClientView() {
  const [appointments, setAppointments] = React.useState<Appointment[]>([])
  const [hydrated, setHydrated] = React.useState(false)
  const [viewMode, setViewMode] = React.useState<"list" | "month" | "week" | "day">("list")
  const [typeFilter, setTypeFilter] = React.useState("ALL")
  const [showAddModal, setShowAddModal] = React.useState(false)
  const [newApt, setNewApt] = React.useState<Partial<Appointment> & { linkedPerson?: string; counsellorId?: string }>({})
  const [people, setPeople] = React.useState<PersonOption[]>([])
  const [owners, setOwners] = React.useState<OwnerOption[]>([])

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

  const fetchLinkOptions = React.useCallback(async () => {
    const supabase = createClient()
    const [studentsRes, leadsRes, profilesRes] = await Promise.all([
      supabase.from("students").select("id, first_name, last_name").order("created_at", { ascending: false }),
      supabase.from("leads").select("id, full_name").order("created_at", { ascending: false }),
      supabase.from("profiles").select("id, full_name, role").in("role", ["Super Admin", "Admin"]).order("full_name", { ascending: true }),
    ])

    const opts: PersonOption[] = []
    if (studentsRes.data) {
      for (const s of studentsRes.data) {
        const name = `${s.first_name || ""} ${s.last_name || ""}`.trim() || "Student"
        opts.push({ value: `student:${s.id}`, label: `Student: ${name}`, kind: "student", id: s.id, name })
      }
    }
    if (leadsRes.data) {
      for (const l of leadsRes.data) {
        const name = l.full_name || "Lead"
        opts.push({ value: `lead:${l.id}`, label: `Lead: ${name}`, kind: "lead", id: l.id, name })
      }
    }
    setPeople(opts)

    if (profilesRes.data) {
      const ownerList = profilesRes.data.map((p) => ({
        id: p.id,
        name: p.full_name || "Owner",
      }))
      setOwners(ownerList)
    }
  }, [])

  React.useEffect(() => {
    fetchAppointments()
    fetchLinkOptions()
    const supabase = createClient()
    const channel = supabase
      .channel("appointments-live-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "appointments" }, () => fetchAppointments())
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchAppointments, fetchLinkOptions])

  const filteredAppts = React.useMemo(() => {
    return appointments.filter((apt) => {
      return typeFilter === "ALL" || apt.type.toLowerCase() === typeFilter.toLowerCase()
    })
  }, [appointments, typeFilter])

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
      toast.error("Failed to update status")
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
      toast.error("Failed to delete appointment")
      return
    }
    setAppointments((prev) => prev.filter((a) => a.id !== id))
    toast.success("Appointment deleted")
  }

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const selectedPerson = people.find((p) => p.value === newApt.linkedPerson)
    const displayName = selectedPerson?.name || newApt.studentName?.trim() || ""
    if (!displayName) {
      toast.error("Please select a student/lead or enter a name")
      return
    }

    const dateRaw = newApt.date || ""
    const timeRaw = newApt.time || ""
    if (!dateRaw || !timeRaw) {
      toast.error("Please select both a date and time")
      return
    }

    const parsedDate = new Date(`${dateRaw}T${timeRaw}`)
    if (Number.isNaN(parsedDate.getTime())) {
      toast.error("Invalid date or time selected")
      return
    }

    const payload: Record<string, unknown> = {
      appointment_type: newApt.type || "Initial counselling",
      scheduled_at: parsedDate.toISOString(),
      mode: newApt.mode || "Office In-Person",
      status: "scheduled",
      notes: newApt.notes?.trim()
        ? selectedPerson
          ? newApt.notes.trim()
          : `${displayName} — ${newApt.notes.trim()}`
        : selectedPerson
        ? ""
        : displayName,
    }

    if (selectedPerson?.kind === "student") {
      payload.student_id = selectedPerson.id
    } else if (selectedPerson?.kind === "lead") {
      payload.lead_id = selectedPerson.id
    }

    const chosenCounsellorId = newApt.counsellorId || owners[0]?.id || null
    if (chosenCounsellorId) {
      payload.counsellor_id = chosenCounsellorId
    }

    const supabase = createClient()
    const { data, error } = await supabase
      .from("appointments")
      .insert([payload])
      .select("*, profiles(full_name), students(first_name, last_name), leads(full_name)")
      .single()

    if (error || !data) {
      toast.error(error?.message || "Failed to book appointment")
      return
    }
    const created = mapDbAppointment(data)
    setAppointments((prev) => [created, ...prev])
    setShowAddModal(false)
    setNewApt({})
    toast.success(`Appointment booked for ${created.studentName} on ${dateRaw} at ${timeRaw}`)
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
          <div className="flex items-center gap-3">
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[var(--ds-text)]">
              Appointments &amp; Schedule
            </h1>
            <span className="px-2.5 py-0.5 rounded-[4px] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] text-xs font-bold border border-[var(--ds-accent)]">
              {appointments.length} Consultations Booked
            </span>
          </div>
          <p className="text-xs md:text-sm text-[var(--ds-text-secondary)] mt-1">
            Manage discovery consultations, university choice reviews, visa briefings, and parent meetings.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Calendar view selector */}
          <div className="flex items-center rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] p-1">
            {(["list", "month", "week", "day"] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold capitalize transition-all ${
                  viewMode === mode
                    ? "bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white"
                    : "text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <Button
            onClick={() => setShowAddModal(true)}
            className="bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white font-semibold rounded-[8px] text-xs flex items-center gap-1.5 h-9 px-4"
          >
            <Plus className="h-4 w-4" /> Book Session
          </Button>
        </div>
      </div>

      {/* Filter and Mode Bar */}
      <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <NativeSelect
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-9 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] font-medium outline-none cursor-pointer"
          >
            <option value="ALL" className="bg-[var(--ds-bg)]">All Session Types</option>
            <option value="Initial counselling" className="bg-[var(--ds-bg)]">Initial counselling</option>
            <option value="Follow-up" className="bg-[var(--ds-bg)]">Follow-up</option>
            <option value="University counselling" className="bg-[var(--ds-bg)]">University counselling</option>
            <option value="Visa counselling" className="bg-[var(--ds-bg)]">Visa counselling</option>
            <option value="Document review" className="bg-[var(--ds-bg)]">Document review</option>
            <option value="Parent meeting" className="bg-[var(--ds-bg)]">Parent meeting</option>
          </NativeSelect>
        </div>

        <div className="flex items-center gap-3 text-xs text-[var(--ds-text-secondary)]">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[4px] bg-emerald-400" /> Office In-Person
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[4px] bg-sky-400" /> Zoom Video
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-[4px] bg-amber-400" /> Phone Call
          </span>
        </div>
      </div>

      {/* Empty state */}
      {filteredAppts.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-4 text-center rounded-[8px] border border-dashed border-[var(--ds-border)] bg-[var(--ds-surface)]">
          <div className="w-14 h-14 rounded-[8px] bg-[var(--ds-accent-subtle)] border border-[var(--ds-accent)] flex items-center justify-center text-[var(--ds-accent)]">
            <CalendarIcon className="h-6 w-6" />
          </div>
          <div>
            <p className="font-bold text-[var(--ds-text)] text-sm">No appointments scheduled</p>
            <p className="text-xs text-[var(--ds-text-secondary)] mt-1 max-w-sm">
              Click &ldquo;Book Session&rdquo; to schedule a student discovery or visa counselling appointment.
            </p>
          </div>
          <Button
            onClick={() => setShowAddModal(true)}
            size="sm"
            className="bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white rounded-[8px] text-xs font-semibold"
          >
            <Plus className="h-3.5 w-3.5 mr-1" /> Book Session
          </Button>
        </div>
      )}

      {/* Appointments Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredAppts.map((apt) => {
          const isDone = apt.status === "Completed"
          const isCancelled = apt.status === "Cancelled"

          return (
            <div
              key={apt.id}
              className={`rounded-[8px] border transition-all duration-200 p-5 space-y-3.5 ${
                isDone
                  ? "border-[var(--ds-border)] bg-[var(--ds-surface)] opacity-60"
                  : isCancelled
                  ? "border-[var(--ds-danger)]/40 bg-[var(--ds-danger-subtle)] opacity-80"
                  : "border-[var(--ds-border)] bg-[var(--ds-surface)] hover:border-[var(--ds-accent)] hover:bg-[var(--ds-bg)]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[var(--ds-text)] leading-snug">{apt.studentName}</h3>
                  <p className="text-xs text-[var(--ds-accent)] font-medium mt-0.5">{apt.type}</p>
                </div>
                <StatusBadge status={apt.status} />
              </div>

              <div className="space-y-1.5 text-xs text-[var(--ds-text-secondary)] pt-2 border-t border-[var(--ds-border)]">
                <div className="flex items-center gap-2">
                  <CalendarIcon className="h-3.5 w-3.5 text-[var(--ds-accent)]" />
                  <span className="font-semibold text-[var(--ds-text)]">{apt.date} at {apt.time}</span>
                </div>
                <div className="flex items-center gap-2">
                  {apt.mode === "Zoom Video" ? (
                    <Video className="h-3.5 w-3.5 text-[var(--ds-accent)]" />
                  ) : apt.mode === "Phone Call" ? (
                    <Phone className="h-3.5 w-3.5 text-[var(--ds-warning)]" />
                  ) : (
                    <Building2 className="h-3.5 w-3.5 text-[var(--ds-success)]" />
                  )}
                  <span>{apt.mode}</span>
                </div>
                <div className="flex items-center gap-2">
                  <User className="h-3.5 w-3.5 text-[var(--ds-text-secondary)]" />
                  <span>Counsellor: <strong className="text-[var(--ds-text)]">{apt.counsellor}</strong></span>
                </div>
              </div>

              {apt.notes && (
                <p className="text-[11px] text-[var(--ds-text-secondary)] italic bg-[var(--ds-bg)] p-2.5 rounded-[8px] border border-[var(--ds-border)] leading-relaxed">
                  &ldquo;{apt.notes}&rdquo;
                </p>
              )}

              {/* Actions */}
              <div className="pt-2 border-t border-[var(--ds-border)] flex items-center justify-between gap-2">
                <NativeSelect
                  value={apt.status}
                  onChange={(e) => handleStatusChange(apt.id, e.target.value as Appointment["status"])}
                  className="h-7 rounded-[4px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-2 text-[11px] text-[var(--ds-text)] font-medium outline-none cursor-pointer"
                >
                  <option value="Scheduled" className="bg-[var(--ds-bg)]">Scheduled</option>
                  <option value="Completed" className="bg-[var(--ds-bg)]">Completed</option>
                  <option value="Cancelled" className="bg-[var(--ds-bg)]">Cancelled</option>
                  <option value="No-Show" className="bg-[var(--ds-bg)]">No Show</option>
                </NativeSelect>

                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleStatusChange(apt.id, "Completed")}
                  className="h-7 text-xs text-[var(--ds-success)] hover:bg-[var(--ds-success-subtle)] rounded-[4px] px-2"
                >
                  Mark Done
                </Button>

                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleDeleteAppointment(apt.id, apt.studentName)}
                  className="h-7 w-7 p-0 text-[var(--ds-text-secondary)] hover:text-[var(--ds-danger)] hover:bg-[var(--ds-danger-subtle)] rounded-[4px] transition-colors"
                  title="Delete Appointment"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )
        })}
      </div>

      {/* Booking Modal */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="max-w-md bg-[var(--ds-surface)] border border-[var(--ds-border)] text-[var(--ds-text)] rounded-[8px]">
          <form onSubmit={handleAddSubmit}>
            <DialogHeader>
              <DialogTitle className="text-[var(--ds-text)] flex items-center gap-2 text-base font-bold">
                <CalendarIcon className="h-5 w-5 text-[var(--ds-accent)]" /> Book Counselling Appointment
              </DialogTitle>
              <DialogDescription className="text-xs text-[var(--ds-text-secondary)]">
                Schedule a consultation session in the office or on Zoom.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="aPerson" className="text-xs font-semibold text-[var(--ds-text-secondary)]">Link Student / Lead *</Label>
                <NativeSelect
                  id="aPerson"
                  className="w-full h-9 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] outline-none cursor-pointer"
                  value={newApt.linkedPerson || ""}
                  onChange={(e) => {
                    const selected = people.find((p) => p.value === e.target.value)
                    setNewApt({
                      ...newApt,
                      linkedPerson: e.target.value,
                      studentName: selected ? selected.name : newApt.studentName,
                    })
                  }}
                >
                  <option value="" className="bg-[var(--ds-bg)]">Select a Student or Lead (or type below)...</option>
                  {people.map((p) => (
                    <option key={p.value} value={p.value} className="bg-[var(--ds-bg)]">
                      {p.label}
                    </option>
                  ))}
                </NativeSelect>
                {!newApt.linkedPerson && (
                  <Input
                    id="aStudent"
                    required={!newApt.linkedPerson}
                    placeholder="Or enter guest / inquiry name"
                    value={newApt.studentName || ""}
                    onChange={(e) => setNewApt({ ...newApt, studentName: e.target.value })}
                    className="bg-[var(--ds-bg)] border-[var(--ds-border)] text-xs text-[var(--ds-text)] rounded-[8px] h-9 mt-1.5"
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="aDate" className="text-xs font-semibold text-[var(--ds-text-secondary)]">Date *</Label>
                  <Input
                    id="aDate"
                    type="date"
                    required
                    value={newApt.date || ""}
                    onChange={(e) => setNewApt({ ...newApt, date: e.target.value })}
                    className="tabular-nums bg-[var(--ds-bg)] border-[var(--ds-border)] text-xs text-[var(--ds-text)] rounded-[8px] h-9"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="aTime" className="text-xs font-semibold text-[var(--ds-text-secondary)]">Time *</Label>
                  <Input
                    id="aTime"
                    type="time"
                    required
                    value={newApt.time || ""}
                    onChange={(e) => setNewApt({ ...newApt, time: e.target.value })}
                    className="tabular-nums bg-[var(--ds-bg)] border-[var(--ds-border)] text-xs text-[var(--ds-text)] rounded-[8px] h-9"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="aType" className="text-xs font-semibold text-[var(--ds-text-secondary)]">Meeting Type</Label>
                  <NativeSelect
                    id="aType"
                    className="w-full h-9 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] outline-none cursor-pointer"
                    value={newApt.type || "Initial counselling"}
                    onChange={(e) => setNewApt({ ...newApt, type: e.target.value as Appointment["type"] })}
                  >
                    {APPOINTMENT_TYPES.map((t) => (
                      <option key={t} value={t} className="bg-[var(--ds-bg)]">
                        {t}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="aMode" className="text-xs font-semibold text-[var(--ds-text-secondary)]">Format / Mode</Label>
                  <NativeSelect
                    id="aMode"
                    className="w-full h-9 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] outline-none cursor-pointer"
                    value={newApt.mode || "Office In-Person"}
                    onChange={(e) => setNewApt({ ...newApt, mode: e.target.value as Appointment["mode"] })}
                  >
                    <option value="Office In-Person" className="bg-[var(--ds-bg)]">Office In-Person</option>
                    <option value="Zoom Video" className="bg-[var(--ds-bg)]">Zoom Video</option>
                    <option value="Phone Call" className="bg-[var(--ds-bg)]">Phone Call</option>
                  </NativeSelect>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="aCounsellor" className="text-xs font-semibold text-[var(--ds-text-secondary)]">Assigned Counsellor</Label>
                <NativeSelect
                  id="aCounsellor"
                  className="w-full h-9 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] outline-none cursor-pointer"
                  value={newApt.counsellorId || owners[0]?.id || ""}
                  onChange={(e) => setNewApt({ ...newApt, counsellorId: e.target.value })}
                >
                  {owners.length === 0 ? (
                    <option value="" className="bg-[var(--ds-bg)]">Owner</option>
                  ) : (
                    owners.map((o) => (
                      <option key={o.id} value={o.id} className="bg-[var(--ds-bg)]">
                        {o.name}
                      </option>
                    ))
                  )}
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="aNotes" className="text-xs font-semibold text-[var(--ds-text-secondary)]">Agenda / Discussion Notes</Label>
                <Input
                  id="aNotes"
                  placeholder="e.g. Review UK scholarship eligibility"
                  value={newApt.notes || ""}
                  onChange={(e) => setNewApt({ ...newApt, notes: e.target.value })}
                  className="bg-[var(--ds-bg)] border-[var(--ds-border)] text-xs text-[var(--ds-text)] rounded-[8px] h-9"
                />
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowAddModal(false)}
                className="text-xs text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] rounded-[8px]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white text-xs font-semibold rounded-[8px]"
              >
                Confirm Booking
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
