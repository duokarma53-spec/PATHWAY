"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { NativeSelect } from "@/components/ui/select"
import {
  Plus,
  UserPlus,
  GraduationCap,
  FileText,
  CheckSquare,
  Calendar,
  CreditCard,
  ChevronDown,
} from "lucide-react"
import { PwButton } from "@/components/design-system"
import { UniversitySearchCombobox } from "@/components/applications/university-search-combobox"
import { Button } from "@/components/ui/button"
import { Modal } from "@/components/ui/modal"
import { Input, Textarea } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { DatePicker } from "@/components/ui/date-picker"
import { TimePicker } from "@/components/ui/time-picker"
import { combineIstDateTimeToIso, toIstDateKey } from "@/lib/date-time"
import { toast } from "sonner"
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error"
import { invalidateCachePrefix } from "@/lib/cache/crm-cache"
import { triggerRemotePush } from "@/lib/notifications/push-service"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"

const AppointmentFormModal = dynamic(
  () =>
    import("@/components/forms/appointment-form-modal").then((m) => m.AppointmentFormModal),
  { ssr: false }
)

type ActionType = "lead" | "application" | "task" | "appointment" | null

interface StudentOption {
  id: string
  name: string
}

interface UniOption {
  id: string
  name: string
}

export function CRMQuickActions({
  className,
  variant = "default",
  renderTrigger,
}: {
  variant?: "default" | "capsule" | string
  className?: string
  renderTrigger?: (openModal: (action: ActionType) => void) => React.ReactNode
}) {
  void variant
  const [activeModal, setActiveModal] = React.useState<ActionType>(null)
  const [dropdownOpen, setDropdownOpen] = React.useState(false)
  const [formData, setFormData] = React.useState<Record<string, string>>({})
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [dirty, setDirty] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [students, setStudents] = React.useState<StudentOption[]>([])
  const [universities, setUniversities] = React.useState<UniOption[]>([])

  const dropdownRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDropdownOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    window.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [])

  React.useEffect(() => {
    setErrors({})
    setDirty(false)
    if (!activeModal || activeModal === "appointment") return

    if (activeModal === "task") {
      setFormData({
        taskDueDate: toIstDateKey(new Date()),
        taskDueTime: "11:30",
        taskPriority: "medium",
      })
    } else if (activeModal === "lead") {
      setFormData({
        destination: "United Kingdom",
        source: "Website Inquiry",
        priority: "medium",
      })
    } else {
      setFormData({})
    }

    if (activeModal === "application") {
      const supabase = createClient()
      supabase
        .from("students")
        .select("id, first_name, last_name")
        .order("created_at", { ascending: false })
        .then(({ data }) => {
          if (data) {
            const list = data.map((s) => ({
              id: s.id,
              name: `${s.first_name || ""} ${s.last_name || ""}`.trim() || "Student",
            }))
            setStudents(list)
            if (list.length > 0) {
              setFormData((prev) => ({
                ...prev,
                appStudentId: prev.appStudentId || list[0].id,
              }))
            }
          }
        })
      supabase
        .from("universities")
        .select("id, name")
        .order("name", { ascending: true })
        .then(({ data }) => {
          if (data) {
            setUniversities(data)
            if (data.length > 0) {
              setFormData((prev) => ({
                ...prev,
                appUniId: prev.appUniId || data[0].id,
              }))
            }
          }
        })
    }
  }, [activeModal])

  const updateField = (key: string, value: string) => {
    setFormData((prev) => ({ ...prev, [key]: value }))
    setDirty(true)
    setErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  const closeModalSafely = () => {
    if (dirty && !window.confirm("You have unsaved changes. Discard them?")) {
      return
    }
    setActiveModal(null)
    setFormData({})
    setErrors({})
    setDirty(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}

    if (activeModal === "lead") {
      if (!formData.firstName?.trim()) nextErrors.firstName = "First name is required."
      if (!formData.lastName?.trim()) nextErrors.lastName = "Last name is required."
      if (!formData.phone?.trim()) nextErrors.phone = "Phone number is required."
    } else if (activeModal === "application") {
      if (!formData.appStudentId) nextErrors.appStudentId = "Please select a student."
      if (!formData.appUniId) nextErrors.appUniId = "Please select a university."
      if (!formData.appCourse?.trim()) nextErrors.appCourse = "Program / course is required."
    } else if (activeModal === "task") {
      if (!formData.taskTitle?.trim()) nextErrors.taskTitle = "Task title is required."
      if (!formData.taskDueDate) nextErrors.taskDueDate = "Due date is required."
      if (!formData.taskDueTime) nextErrors.taskDueTime = "Due time is required."
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      return
    }

    setLoading(true)
    const supabase = createClient()

    try {
      if (activeModal === "lead") {
        const fullName = `${formData.firstName.trim()} ${formData.lastName.trim()}`
        const { error } = await supabase.from("leads").insert([
          {
            full_name: fullName,
            email: formData.email?.trim() || null,
            phone: formData.phone.trim(),
            destination: formData.destination || "United Kingdom",
            course: formData.course?.trim() || "",
            lead_source: formData.source || "Website Inquiry",
            priority: (formData.priority || "medium").toLowerCase(),
            status: "new",
          },
        ])
        if (error) throw error
        invalidateCachePrefix("leads:")
        invalidateCachePrefix("today:")
        void triggerRemotePush({
          title: `New Inquiry: ${fullName}`,
          body: `Added for ${formData.destination || "Counselling"}${formData.course?.trim() ? ` (${formData.course.trim()})` : ""}.`,
          url: "/leads",
          tag: `lead-${Date.now()}`,
        })
        toast.success("Enquiry saved")
      } else if (activeModal === "application") {
        const appRef = `APP-${Date.now().toString().slice(-6)}`
        const { error } = await supabase.from("applications").insert([
          {
            application_ref: appRef,
            student_id: formData.appStudentId,
            university_id: formData.appUniId,
            course_name: formData.appCourse.trim(),
            intake_term: formData.appIntake?.trim() || "Sept 2026",
            status: "university_shortlisted",
          },
        ])
        if (error) throw error
        invalidateCachePrefix("applications:")
        invalidateCachePrefix("today:")
        toast.success(`Application ${appRef} created`)
      } else if (activeModal === "task") {
        const dueIso = combineIstDateTimeToIso(
          formData.taskDueDate || toIstDateKey(new Date()),
          formData.taskDueTime || "11:30"
        )
        if (!dueIso) {
          setErrors({ taskDueDate: "Please select a valid date and time." })
          return
        }
        const { error } = await supabase.from("tasks").insert([
          {
            title: formData.taskTitle.trim(),
            description: formData.taskNotes?.trim() || "",
            due_date: dueIso,
            priority: (formData.taskPriority || "medium").toLowerCase(),
            category: "follow_up",
            status: "pending",
          },
        ])
        if (error) throw error
        invalidateCachePrefix("tasks:")
        invalidateCachePrefix("today:")
        void triggerRemotePush({
          title: "New Task Added",
          body: formData.taskTitle.trim(),
          url: "/tasks",
          tag: `task-${Date.now()}`,
        })
        toast.success("Follow-up scheduled")
      }

      setDirty(false)
      setActiveModal(null)
      setFormData({})
    } catch (err: unknown) {
      toast.error(toFriendlyErrorMessage(err, "Failed to save record. Please try again."))
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {renderTrigger ? (
        renderTrigger((action) => setActiveModal(action))
      ) : (
        <div className={cn("relative inline-block text-left", className)} ref={dropdownRef}>
          <PwButton
            type="button"
            size="sm"
            variant="primary"
            onClick={() => setDropdownOpen((open) => !open)}
            aria-expanded={dropdownOpen}
            aria-haspopup="menu"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New</span>
            <ChevronDown className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
          </PwButton>

          {dropdownOpen && (
            <div
              role="menu"
              className="glass-overlay origin-top-right absolute right-0 mt-2 w-56 rounded-[18px] p-1.5 z-50 space-y-0.5"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setActiveModal("lead")
                  setDropdownOpen(false)
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-[#33312E] hover:bg-white/55 rounded-[10px] transition-colors text-left cursor-pointer"
              >
                <UserPlus className="h-4 w-4 text-[#E99445] shrink-0" aria-hidden="true" />
                <span>New Enquiry</span>
              </button>
              <Link
                href="/students/new"
                role="menuitem"
                onClick={() => setDropdownOpen(false)}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-[#33312E] hover:bg-white/55 rounded-[10px] transition-colors text-left"
              >
                <GraduationCap className="h-4 w-4 text-[#E99445] shrink-0" aria-hidden="true" />
                <span>Add Student</span>
              </Link>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setActiveModal("application")
                  setDropdownOpen(false)
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-[#33312E] hover:bg-white/55 rounded-[10px] transition-colors text-left cursor-pointer"
              >
                <FileText className="h-4 w-4 text-[#E99445] shrink-0" aria-hidden="true" />
                <span>Create Application</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setActiveModal("appointment")
                  setDropdownOpen(false)
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-[#33312E] hover:bg-white/55 rounded-[10px] transition-colors text-left cursor-pointer"
              >
                <Calendar className="h-4 w-4 text-[#E99445] shrink-0" aria-hidden="true" />
                <span>Schedule Session</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setActiveModal("task")
                  setDropdownOpen(false)
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-[#33312E] hover:bg-white/55 rounded-[10px] transition-colors text-left cursor-pointer"
              >
                <CheckSquare className="h-4 w-4 text-[#E99445] shrink-0" aria-hidden="true" />
                <span>New Follow-up</span>
              </button>
              <Link
                href="/payments?new=1"
                role="menuitem"
                onClick={() => setDropdownOpen(false)}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-[#33312E] hover:bg-white/55 rounded-[10px] transition-colors text-left"
              >
                <CreditCard className="h-4 w-4 text-[#E99445] shrink-0" aria-hidden="true" />
                <span>Record Payment</span>
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Appointment Modal */}
      {activeModal === "appointment" && (
        <AppointmentFormModal
          open={true}
          onOpenChange={(open) => !open && setActiveModal(null)}
          onCreated={() => {
            invalidateCachePrefix("appointments:")
            invalidateCachePrefix("today:")
          }}
        />
      )}

      {/* Lead / Application / Task Modal */}
      <Modal
        open={activeModal === "lead" || activeModal === "application" || activeModal === "task"}
        onOpenChange={(open) => !open && setActiveModal(null)}
        title={
          activeModal === "lead"
            ? "New Lead"
            : activeModal === "application"
            ? "New Application"
            : "New Task"
        }
        description={
          activeModal === "lead"
            ? "Record an incoming prospective student enquiry."
            : activeModal === "application"
            ? "Start a university application for an enrolled student."
            : "Schedule a follow-up reminder or task."
        }
        dirty={dirty}
        className="max-w-lg"
      >
        {activeModal === "lead" && (
          <form noValidate onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="qa-firstName">First name *</Label>
                <Input
                  id="qa-firstName"
                  value={formData.firstName || ""}
                  onChange={(e) => updateField("firstName", e.target.value)}
                  placeholder="Aarav"
                />
                {errors.firstName && (
                  <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                    {errors.firstName}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="qa-lastName">Last name *</Label>
                <Input
                  id="qa-lastName"
                  value={formData.lastName || ""}
                  onChange={(e) => updateField("lastName", e.target.value)}
                  placeholder="Mehta"
                />
                {errors.lastName && (
                  <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                    {errors.lastName}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="qa-email">Email address</Label>
                <Input
                  id="qa-email"
                  type="email"
                  value={formData.email || ""}
                  onChange={(e) => updateField("email", e.target.value)}
                  placeholder="aarav@example.com"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="qa-phone">Phone / WhatsApp *</Label>
                <Input
                  id="qa-phone"
                  value={formData.phone || ""}
                  onChange={(e) => updateField("phone", e.target.value)}
                  placeholder="+91 98200..."
                />
                {errors.phone && (
                  <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                    {errors.phone}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="qa-destination">Target destination</Label>
                <NativeSelect
                  id="qa-destination"
                  value={formData.destination || "United Kingdom"}
                  onChange={(e) => updateField("destination", e.target.value)}
                >
                  <option value="United Kingdom">United Kingdom</option>
                  <option value="United States">United States</option>
                  <option value="Canada">Canada</option>
                  <option value="Australia">Australia</option>
                  <option value="Germany">Germany</option>
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="qa-course">Intended course</Label>
                <Input
                  id="qa-course"
                  value={formData.course || ""}
                  onChange={(e) => updateField("course", e.target.value)}
                  placeholder="MSc Data Science"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="qa-source">Lead source</Label>
                <NativeSelect
                  id="qa-source"
                  value={formData.source || "Website Inquiry"}
                  onChange={(e) => updateField("source", e.target.value)}
                >
                  <option value="Website Inquiry">Website Form</option>
                  <option value="WhatsApp">WhatsApp</option>
                  <option value="Phone Call">Phone Call</option>
                  <option value="Walk-in">Walk-in</option>
                  <option value="Referral">Referral</option>
                </NativeSelect>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="qa-priority">Priority</Label>
                <NativeSelect
                  id="qa-priority"
                  value={formData.priority || "medium"}
                  onChange={(e) => updateField("priority", e.target.value)}
                >
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                  <option value="low">Low</option>
                </NativeSelect>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={closeModalSafely}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? "Saving..." : "Save Lead"}
              </Button>
            </div>
          </form>
        )}

        {activeModal === "application" && (
          <form noValidate onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="qa-appStudentId">Student *</Label>
              <NativeSelect
                id="qa-appStudentId"
                value={formData.appStudentId || ""}
                onChange={(e) => updateField("appStudentId", e.target.value)}
              >
                {students.length === 0 ? (
                  <option value="">No students added yet</option>
                ) : (
                  students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))
                )}
              </NativeSelect>
              {errors.appStudentId && (
                <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                  {errors.appStudentId}
                </p>
              )}
            </div>

            <UniversitySearchCombobox
              id="qa-appUniId"
              label="University *"
              valueId={formData.appUniId || ""}
              valueLabel={
                formData.appUniLabel ||
                universities.find((u) => u.id === formData.appUniId)?.name ||
                ""
              }
              error={errors.appUniId}
              onSelect={(uni) => {
                if (!uni) {
                  updateField("appUniId", "")
                  setFormData((prev) => ({ ...prev, appUniLabel: "" }))
                  return
                }
                setUniversities((prev) =>
                  prev.some((u) => u.id === uni.id) ? prev : [...prev, { id: uni.id, name: uni.name }]
                )
                updateField("appUniId", uni.id)
                setFormData((prev) => ({
                  ...prev,
                  appUniLabel: `${uni.name} (${uni.country})`,
                }))
              }}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="qa-appCourse">Program / Course *</Label>
                <Input
                  id="qa-appCourse"
                  value={formData.appCourse || ""}
                  onChange={(e) => updateField("appCourse", e.target.value)}
                  placeholder="MSc Data Science"
                />
                {errors.appCourse && (
                  <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                    {errors.appCourse}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="qa-appIntake">Intake</Label>
                <Input
                  id="qa-appIntake"
                  value={formData.appIntake || ""}
                  onChange={(e) => updateField("appIntake", e.target.value)}
                  placeholder="Sept 2026"
                />
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={closeModalSafely}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? "Saving..." : "Save Application"}
              </Button>
            </div>
          </form>
        )}

        {activeModal === "task" && (
          <form noValidate onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="qa-taskTitle">Task title *</Label>
              <Input
                id="qa-taskTitle"
                value={formData.taskTitle || ""}
                onChange={(e) => updateField("taskTitle", e.target.value)}
                placeholder="Follow up regarding CAS letter"
              />
              {errors.taskTitle && (
                <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                  {errors.taskTitle}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="qa-taskDueDate">Due date (India time) *</Label>
                <DatePicker
                  id="qa-taskDueDate"
                  value={formData.taskDueDate || ""}
                  onChange={(v) => updateField("taskDueDate", v)}
                />
                {errors.taskDueDate && (
                  <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                    {errors.taskDueDate}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="qa-taskDueTime">Due time (India time) *</Label>
                <TimePicker
                  id="qa-taskDueTime"
                  value={formData.taskDueTime || ""}
                  onChange={(v) => updateField("taskDueTime", v)}
                />
                {errors.taskDueTime && (
                  <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                    {errors.taskDueTime}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qa-taskPriority">Priority</Label>
              <NativeSelect
                id="qa-taskPriority"
                value={formData.taskPriority || "medium"}
                onChange={(e) => updateField("taskPriority", e.target.value)}
              >
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
                <option value="low">Low</option>
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qa-taskNotes">Notes</Label>
              <Textarea
                id="qa-taskNotes"
                rows={3}
                value={formData.taskNotes || ""}
                onChange={(e) => updateField("taskNotes", e.target.value)}
                placeholder="Optional follow-up context..."
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={closeModalSafely}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? "Saving..." : "Save Task"}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  )
}
