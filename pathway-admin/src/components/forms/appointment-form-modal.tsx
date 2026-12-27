"use client"

import * as React from "react"
import { AlertTriangle, ChevronDown, Search, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { createClient } from "@/lib/supabase/client"
import { triggerRemotePush } from "@/lib/notifications/push-service"
import { Button } from "@/components/ui/button"
import { Input, Textarea } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/select"
import { DatePicker } from "@/components/ui/date-picker"
import { TimePicker } from "@/components/ui/time-picker"
import { Modal } from "@/components/ui/modal"
import {
  combineIstDateTimeToIso,
  formatIstDate,
  formatIstTime,
  toIstDateKey,
} from "@/lib/date-time"
import type { Appointment } from "@/lib/crm-types"

export const APPOINTMENT_TYPES: Appointment["type"][] = [
  "Initial counselling",
  "Follow-up",
  "University counselling",
  "Visa counselling",
  "Document review",
  "Parent meeting",
]

interface PersonOption {
  value: string
  kind: "student" | "lead"
  id: string
  name: string
  sub: string
}

interface StaffOption {
  id: string
  name: string
}

interface AppointmentFormModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onCreated?: (row: any) => void
}

export function AppointmentFormModal({
  open,
  onOpenChange,
  onCreated,
}: AppointmentFormModalProps) {
  const [people, setPeople] = React.useState<PersonOption[]>([])
  const [staff, setStaff] = React.useState<StaffOption[]>([])
  const [currentUserId, setCurrentUserId] = React.useState<string>("")

  // Form fields
  const [linkedPerson, setLinkedPerson] = React.useState("")
  const [personSearch, setPersonSearch] = React.useState("")
  const [personOpen, setPersonOpen] = React.useState(false)
  const [dateVal, setDateVal] = React.useState("")
  const [timeVal, setTimeVal] = React.useState("11:30")
  const [aptType, setAptType] = React.useState<Appointment["type"]>("Initial counselling")
  const [mode, setMode] = React.useState<Appointment["mode"]>("Office In-Person")
  const [counsellorId, setCounsellorId] = React.useState("")
  const [notes, setNotes] = React.useState("")

  // Inline "Add new lead" state
  const [addingLead, setAddingLead] = React.useState(false)
  const [newLeadName, setNewLeadName] = React.useState("")
  const [newLeadPhone, setNewLeadPhone] = React.useState("")
  const [newLeadDest, setNewLeadDest] = React.useState("United Kingdom")
  const [savingLead, setSavingLead] = React.useState(false)
  const [newLeadError, setNewLeadError] = React.useState<string | null>(null)

  // Validation & conflict state
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [conflictWarning, setConflictWarning] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [dirty, setDirty] = React.useState(false)

  const comboboxRef = React.useRef<HTMLDivElement>(null)

  const resetForm = React.useCallback((defaultStaffId: string) => {
    setLinkedPerson("")
    setPersonSearch("")
    setPersonOpen(false)
    setDateVal(toIstDateKey(new Date()))
    setTimeVal("11:30")
    setAptType("Initial counselling")
    setMode("Office In-Person")
    setCounsellorId(defaultStaffId)
    setNotes("")
    setAddingLead(false)
    setNewLeadName("")
    setNewLeadPhone("")
    setNewLeadDest("United Kingdom")
    setNewLeadError(null)
    setErrors({})
    setConflictWarning(null)
    setDirty(false)
  }, [])

  React.useEffect(() => {
    if (!open) return
    const supabase = createClient()

    Promise.all([
      supabase.auth.getUser(),
      supabase.from("students").select("id, first_name, last_name, phone, email").order("created_at", { ascending: false }),
      supabase.from("leads").select("id, full_name, phone, email").order("created_at", { ascending: false }),
      supabase.from("profiles").select("id, full_name, role").order("full_name", { ascending: true }),
    ]).then(([authRes, stuRes, leadRes, profRes]) => {
      const uid = authRes.data?.user?.id || ""
      setCurrentUserId(uid)

      const opts: PersonOption[] = []
      if (stuRes.data) {
        for (const s of stuRes.data) {
          const name = `${s.first_name || ""} ${s.last_name || ""}`.trim() || "Student"
          opts.push({
            value: `student:${s.id}`,
            kind: "student",
            id: s.id,
            name,
            sub: `Student • ${s.phone || s.email || "No phone"}`,
          })
        }
      }
      if (leadRes.data) {
        for (const l of leadRes.data) {
          opts.push({
            value: `lead:${l.id}`,
            kind: "lead",
            id: l.id,
            name: l.full_name || "Lead",
            sub: `Lead • ${l.phone || l.email || "No phone"}`,
          })
        }
      }
      setPeople(opts)

      const staffList: StaffOption[] = (profRes.data || []).map((p) => ({
        id: p.id,
        name: p.full_name || "Counsellor",
      }))
      setStaff(staffList)

      const matchedCurrent = staffList.find((s) => s.id === uid)?.id || staffList[0]?.id || ""
      resetForm(matchedCurrent)
    })
  }, [open, resetForm])

  // Close searchable dropdown when clicking outside
  React.useEffect(() => {
    if (!personOpen) return
    const handleOutside = (e: MouseEvent) => {
      if (comboboxRef.current && !comboboxRef.current.contains(e.target as Node)) {
        setPersonOpen(false)
      }
    }
    document.addEventListener("mousedown", handleOutside)
    return () => document.removeEventListener("mousedown", handleOutside)
  }, [personOpen])

  // Check overlapping counsellor bookings in IST
  React.useEffect(() => {
    if (!open || !counsellorId || !dateVal || !timeVal) {
      setConflictWarning(null)
      return
    }
    const targetIso = combineIstDateTimeToIso(dateVal, timeVal)
    if (!targetIso) {
      setConflictWarning(null)
      return
    }
    const targetMs = new Date(targetIso).getTime()
    const windowStart = new Date(targetMs - 44 * 60 * 1000).toISOString()
    const windowEnd = new Date(targetMs + 44 * 60 * 1000).toISOString()

    let cancelled = false
    const supabase = createClient()
    supabase
      .from("appointments")
      .select("id, scheduled_at, students(first_name, last_name), leads(full_name)")
      .eq("counsellor_id", counsellorId)
      .neq("status", "cancelled")
      .gte("scheduled_at", windowStart)
      .lte("scheduled_at", windowEnd)
      .then(({ data }) => {
        if (cancelled) return
        if (data && data.length > 0) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const first = data[0] as any
          const withWho = first.students
            ? `${first.students.first_name || ""} ${first.students.last_name || ""}`.trim()
            : first.leads?.full_name || "another client"
          const staffName = staff.find((s) => s.id === counsellorId)?.name || "This counsellor"
          setConflictWarning(
            `${staffName} already has a booking with ${withWho} at ${formatIstTime(
              first.scheduled_at
            )} (${formatIstDate(first.scheduled_at)} IST).`
          )
        } else {
          setConflictWarning(null)
        }
      })

    return () => {
      cancelled = true
    }
  }, [open, counsellorId, dateVal, timeVal, staff])

  const filteredPeople = React.useMemo(() => {
    const q = personSearch.toLowerCase().trim()
    if (!q) return people.slice(0, 30)
    return people
      .filter(
        (p) => p.name.toLowerCase().includes(q) || p.sub.toLowerCase().includes(q)
      )
      .slice(0, 30)
  }, [people, personSearch])

  const selectedPersonObj = React.useMemo(
    () => people.find((p) => p.value === linkedPerson) || null,
    [people, linkedPerson]
  )

  const handleQuickAddLead = async () => {
    const trimmedName = newLeadName.trim()
    const trimmedPhone = newLeadPhone.trim()
    if (!trimmedName || !trimmedPhone) {
      setNewLeadError("Enter both lead full name and phone number.")
      return
    }
    setNewLeadError(null)
    setSavingLead(true)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("leads")
        .insert([
          {
            full_name: trimmedName,
            phone: trimmedPhone,
            destination: newLeadDest,
            lead_source: "Walk-in",
            priority: "medium",
            status: "new",
            assigned_counsellor: currentUserId || null,
          },
        ])
        .select("id, full_name, phone")
        .single()

      if (error || !data) {
        setNewLeadError(error?.message || "Could not create lead.")
        return
      }

      const newOpt: PersonOption = {
        value: `lead:${data.id}`,
        kind: "lead",
        id: data.id,
        name: data.full_name,
        sub: `Lead • ${data.phone || "No phone"}`,
      }
      setPeople((prev) => [newOpt, ...prev])
      setLinkedPerson(newOpt.value)
      setDirty(true)
      setAddingLead(false)
      setNewLeadName("")
      setNewLeadPhone("")
      setErrors((prev) => {
        const next = { ...prev }
        delete next.linkedPerson
        return next
      })
      toast.success(`Added lead "${data.full_name}"`)
    } finally {
      setSavingLead(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const nextErrors: Record<string, string> = {}
    if (!linkedPerson || !selectedPersonObj) {
      nextErrors.linkedPerson = "Please select a student or lead, or add a new lead."
    }
    if (!dateVal) {
      nextErrors.date = "Please choose an appointment date."
    }
    if (!timeVal) {
      nextErrors.time = "Please choose an appointment time."
    }
    const scheduledIso = combineIstDateTimeToIso(dateVal, timeVal)
    if (dateVal && timeVal && !scheduledIso) {
      nextErrors.time = "Please provide a valid India Standard Time slot."
    }

    if (Object.keys(nextErrors).length > 0 || !selectedPersonObj || !scheduledIso) {
      setErrors(nextErrors)
      return
    }

    setErrors({})
    setSaving(true)
    try {
      const payload: Record<string, unknown> = {
        appointment_type: aptType,
        scheduled_at: scheduledIso,
        mode,
        status: "scheduled",
        notes: notes.trim(),
        counsellor_id: counsellorId || currentUserId || null,
      }
      if (selectedPersonObj.kind === "student") {
        payload.student_id = selectedPersonObj.id
      } else {
        payload.lead_id = selectedPersonObj.id
      }

      const supabase = createClient()
      const { data, error } = await supabase
        .from("appointments")
        .insert([payload])
        .select("*, profiles(full_name), students(first_name, last_name), leads(full_name)")
        .single()

      if (error || !data) {
        toast.error(error?.message || "Failed to save appointment")
        return
      }

      void triggerRemotePush({
        title: "New Session Scheduled",
        body: `${selectedPersonObj.name} on ${formatIstDate(dateVal)} at ${formatIstTime(timeVal)}.`,
        url: "/appointments",
        tag: `appt-${data.id || Date.now()}`,
      })
      toast.success(
        `Appointment booked for ${selectedPersonObj.name} on ${formatIstDate(dateVal)} at ${formatIstTime(timeVal)}`
      )
      setDirty(false)
      onCreated?.(data)
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Book Appointment"
      description="Schedule a counselling session (India Standard Time)."
      dirty={dirty}
      className="max-w-lg"
    >
      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        {/* Student or Lead Searchable Dropdown */}
        <div className="space-y-1.5" ref={comboboxRef}>
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="apt-person-trigger">Student or lead *</Label>
            <button
              type="button"
              onClick={() => {
                setAddingLead((v) => !v)
                setPersonOpen(false)
              }}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--ds-accent)] hover:underline"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {addingLead ? "Cancel new lead" : "+ Add new lead"}
            </button>
          </div>

          {!addingLead ? (
            <div className="relative">
              <button
                id="apt-person-trigger"
                type="button"
                aria-expanded={personOpen}
                aria-haspopup="listbox"
                aria-invalid={Boolean(errors.linkedPerson)}
                onClick={() => setPersonOpen((o) => !o)}
                className={`flex h-9 w-full items-center justify-between rounded-[12px] border bg-[var(--ds-surface)] px-3 text-[14px] text-left focus-visible:outline-none focus-visible:border-[var(--ds-accent)] focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)]/25 ${
                  errors.linkedPerson ? "border-[var(--ds-danger)]" : "border-[var(--ds-border)]"
                }`}
              >
                <span className={selectedPersonObj ? "text-[var(--ds-text)] truncate" : "text-[var(--ds-text-secondary)] truncate"}>
                  {selectedPersonObj ? `${selectedPersonObj.name} (${selectedPersonObj.kind === "student" ? "Student" : "Lead"})` : "Search or select a student or lead..."}
                </span>
                <ChevronDown className="h-4 w-4 text-[var(--ds-text-secondary)] shrink-0 ml-2" />
              </button>

              {personOpen && (
                <div className="glass-overlay absolute left-0 right-0 mt-1 rounded-[16px] z-[95] p-2 space-y-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--ds-text-secondary)]" />
                    <Input
                      autoFocus
                      placeholder="Type name or phone..."
                      value={personSearch}
                      onChange={(e) => setPersonSearch(e.target.value)}
                      className="pl-8 h-8"
                    />
                  </div>

                  <div role="listbox" className="max-h-44 overflow-y-auto custom-scrollbar space-y-0.5">
                    {filteredPeople.length === 0 ? (
                      <p className="px-2.5 py-2 text-[12px] text-[var(--ds-text-secondary)]">
                        No matching student or lead found.
                      </p>
                    ) : (
                      filteredPeople.map((p) => (
                        <button
                          key={p.value}
                          type="button"
                          role="option"
                          aria-selected={linkedPerson === p.value}
                          onClick={() => {
                            setLinkedPerson(p.value)
                            setPersonOpen(false)
                            setDirty(true)
                            setErrors((prev) => {
                              const next = { ...prev }
                              delete next.linkedPerson
                              return next
                            })
                          }}
                          className={`w-full text-left px-2.5 py-1.5 rounded-[4px] transition-colors ${
                            linkedPerson === p.value
                              ? "bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)]"
                              : "hover:bg-[var(--ds-bg)] text-[var(--ds-text)]"
                          }`}
                        >
                          <span className="block text-[14px] font-medium truncate">{p.name}</span>
                          <span className="block text-[12px] text-[var(--ds-text-secondary)] truncate">
                            {p.sub}
                          </span>
                        </button>
                      ))
                    )}
                  </div>

                  <div className="pt-1.5 border-t border-[var(--ds-border)]">
                    <button
                      type="button"
                      onClick={() => {
                        setAddingLead(true)
                        setPersonOpen(false)
                        if (personSearch.trim()) setNewLeadName(personSearch.trim())
                      }}
                      className="w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] text-[12px] font-medium text-[var(--ds-accent)] hover:bg-[var(--ds-accent-subtle)]"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Add new lead
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] p-3 space-y-3">
              <p className="text-[12px] font-semibold text-[var(--ds-text)]">New Lead</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="quick-lead-name">Full name *</Label>
                  <Input
                    id="quick-lead-name"
                    value={newLeadName}
                    onChange={(e) => {
                      setNewLeadName(e.target.value)
                      setNewLeadError(null)
                    }}
                    placeholder="e.g. Aarav Mehta"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="quick-lead-phone">Phone *</Label>
                  <Input
                    id="quick-lead-phone"
                    value={newLeadPhone}
                    onChange={(e) => {
                      setNewLeadPhone(e.target.value)
                      setNewLeadError(null)
                    }}
                    placeholder="+91 98..."
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="quick-lead-dest">Destination</Label>
                <NativeSelect
                  id="quick-lead-dest"
                  value={newLeadDest}
                  onChange={(e) => setNewLeadDest(e.target.value)}
                >
                  <option value="United Kingdom">United Kingdom</option>
                  <option value="United States">United States</option>
                  <option value="Canada">Canada</option>
                  <option value="Australia">Australia</option>
                  <option value="Germany">Germany</option>
                </NativeSelect>
              </div>
              {newLeadError && (
                <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                  {newLeadError}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setAddingLead(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={savingLead}
                  onClick={handleQuickAddLead}
                >
                  {savingLead ? "Adding..." : "Save Lead"}
                </Button>
              </div>
            </div>
          )}

          {errors.linkedPerson && (
            <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
              {errors.linkedPerson}
            </p>
          )}
        </div>

        {/* Date & Time (India time) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="apt-date">Date (India time) *</Label>
            <DatePicker
              id="apt-date"
              value={dateVal}
              aria-invalid={Boolean(errors.date)}
              onChange={(v) => {
                setDateVal(v)
                setDirty(true)
                setErrors((prev) => {
                  const next = { ...prev }
                  delete next.date
                  return next
                })
              }}
            />
            {errors.date && (
              <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                {errors.date}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="apt-time">Time (India time) *</Label>
            <TimePicker
              id="apt-time"
              value={timeVal}
              aria-invalid={Boolean(errors.time)}
              onChange={(v) => {
                setTimeVal(v)
                setDirty(true)
                setErrors((prev) => {
                  const next = { ...prev }
                  delete next.time
                  return next
                })
              }}
            />
            {errors.time && (
              <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                {errors.time}
              </p>
            )}
          </div>
        </div>

        {/* Counsellor & Mode / Type */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="apt-counsellor">Counsellor</Label>
            <NativeSelect
              id="apt-counsellor"
              value={counsellorId}
              onChange={(e) => {
                setCounsellorId(e.target.value)
                setDirty(true)
              }}
            >
              {staff.length === 0 ? (
                <option value="">Owner</option>
              ) : (
                staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))
              )}
            </NativeSelect>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="apt-mode">Mode</Label>
            <NativeSelect
              id="apt-mode"
              value={mode}
              onChange={(e) => {
                setMode(e.target.value as Appointment["mode"])
                setDirty(true)
              }}
            >
              <option value="Office In-Person">Office In-Person</option>
              <option value="Zoom Video">Zoom Video</option>
              <option value="Phone Call">Phone Call</option>
            </NativeSelect>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="apt-type">Session type</Label>
          <NativeSelect
            id="apt-type"
            value={aptType}
            onChange={(e) => {
              setAptType(e.target.value as Appointment["type"])
              setDirty(true)
            }}
          >
            {APPOINTMENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </NativeSelect>
        </div>

        {/* Conflict Warning Banner */}
        {conflictWarning && (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-[8px] border border-[var(--ds-warning)] bg-[var(--ds-warning-subtle)] p-3 text-[12px] text-[var(--ds-warning)]"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{conflictWarning}</span>
          </div>
        )}

        {/* Notes (Multi-line) */}
        <div className="space-y-1.5">
          <Label htmlFor="apt-notes">Notes</Label>
          <Textarea
            id="apt-notes"
            rows={3}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value)
              setDirty(true)
            }}
            placeholder="Discussion agenda or preparation notes..."
          />
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              if (dirty && !window.confirm("You have unsaved changes. Discard them?")) {
                return
              }
              onOpenChange(false)
            }}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save Appointment"}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
