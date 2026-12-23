"use client"

import * as React from "react"
import { Plus, UserPlus, GraduationCap, FileText, CheckSquare, Calendar, Upload, ChevronDown } from "lucide-react"
import { Button } from "@/components/ui/button"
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
import { toast } from "sonner"
import { createClient } from "@/lib/supabase/client"
import { useLocalVault } from "@/lib/local-vault/vault-context"
import { CATEGORY_UI_TO_DB, recalculateStudentDocumentProgress } from "@/lib/local-vault/documents-service"
import type { StudentDocument } from "@/lib/crm-types"

type ActionType = "lead" | "student" | "application" | "task" | "appointment" | "document" | null

interface StudentOption {
  id: string
  name: string
}

interface UniOption {
  id: string
  name: string
}

export function CRMQuickActions({ className }: { variant?: string; className?: string }) {
  const { status: vaultStatus, linkVault, unlockVault, saveDocumentToVault } = useLocalVault()
  const [activeModal, setActiveModal] = React.useState<ActionType>(null)
  const [dropdownOpen, setDropdownOpen] = React.useState(false)
  const [formData, setFormData] = React.useState<Record<string, string>>({})
  const [docFile, setDocFile] = React.useState<File | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [students, setStudents] = React.useState<StudentOption[]>([])
  const [universities, setUniversities] = React.useState<UniOption[]>([])

  React.useEffect(() => {
    if (!activeModal) return
    const supabase = createClient()
    if (activeModal === "application" || activeModal === "document") {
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
                docStudentId: prev.docStudentId || list[0].id,
              }))
            }
          }
        })
    }
    if (activeModal === "application") {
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

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    const supabase = createClient()

    try {
      if (activeModal === "lead") {
        const fullName = `${formData.firstName || ""} ${formData.lastName || ""}`.trim()
        const { error } = await supabase.from("leads").insert([
          {
            full_name: fullName,
            email: formData.email || null,
            phone: formData.phone || "",
            destination: formData.destination || "United Kingdom",
            course: formData.course || "",
            lead_source: formData.source || "Website Inquiry",
            priority: (formData.priority || "medium").toLowerCase(),
            status: "new",
          },
        ])
        if (error) throw error
        toast.success("Lead saved to Supabase")
      } else if (activeModal === "student") {
        const parts = (formData.stuName || "").trim().split(" ")
        const firstName = parts[0] || "Student"
        const lastName = parts.slice(1).join(" ") || "-"
        const { error } = await supabase.from("students").insert([
          {
            first_name: firstName,
            last_name: lastName,
            email: formData.stuEmail,
            phone: formData.stuPhone || null,
            passport_number: formData.stuPassport || null,
            status: "active",
          },
        ])
        if (error) throw error
        toast.success("Student profile saved to Supabase")
      } else if (activeModal === "application") {
        if (!formData.appStudentId || !formData.appUniId) {
          toast.error("Please ensure a student and university exist first")
          return
        }
        const appRef = `APP-${Date.now().toString().slice(-6)}`
        const { error } = await supabase.from("applications").insert([
          {
            application_ref: appRef,
            student_id: formData.appStudentId,
            university_id: formData.appUniId,
            course_name: formData.appCourse || "Degree Program",
            intake_term: formData.appIntake || "Sept 2026",
            status: "university_shortlisted",
          },
        ])
        if (error) throw error
        toast.success(`Application ${appRef} created in Supabase`)
      } else if (activeModal === "task") {
        const dueIso = formData.taskDue
          ? new Date(formData.taskDue).toISOString()
          : new Date(Date.now() + 86400000).toISOString()
        const { error } = await supabase.from("tasks").insert([
          {
            title: formData.taskTitle,
            due_date: dueIso,
            priority: (formData.taskPriority || "medium").toLowerCase(),
            category: "follow_up",
            status: "pending",
          },
        ])
        if (error) throw error
        toast.success("Task scheduled in Supabase")
      } else if (activeModal === "appointment") {
        const scheduledAt = new Date(`${formData.aptDate}T${formData.aptTime}:00`).toISOString()
        const { error } = await supabase.from("appointments").insert([
          {
            appointment_type: formData.aptType || "Initial Counselling",
            scheduled_at: scheduledAt,
            mode: formData.aptMode || "Office In-Person",
            status: "scheduled",
            notes: formData.aptStudent || "",
          },
        ])
        if (error) throw error
        toast.success("Appointment booked in Supabase")
      } else if (activeModal === "document") {
        if (!formData.docStudentId) {
          toast.error("Select a student first")
          return
        }
        if (!docFile) {
          toast.error("Please select a file")
          return
        }
        if (vaultStatus === "unlinked") {
          const linked = await linkVault("Office Laptop Vault")
          if (!linked) return
        } else if (vaultStatus === "locked") {
          const unlocked = await unlockVault()
          if (!unlocked) return
        } else if (vaultStatus === "unsupported") {
          toast.error("Raw files can only be saved locally on a desktop Chrome/Edge browser.")
          return
        }
        const catUi = (formData.docCategory || "Passport") as StudentDocument["category"]
        const res = await saveDocumentToVault({
          studentId: formData.docStudentId,
          documentType: catUi,
          category: CATEGORY_UI_TO_DB[catUi] || "other",
          file: docFile,
        })
        if (!res.success) {
          toast.error(res.error || "Local Vault save failed")
          return
        }
        await recalculateStudentDocumentProgress(formData.docStudentId)
        toast.success("Saved to Laptop Local Vault & synced metadata to Supabase")
      }

      setActiveModal(null)
      setFormData({})
      setDocFile(null)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save record")
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <div className="relative inline-block text-left">
        <Button
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className={`bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-medium rounded-xl shadow-md shadow-orange-500/20 border border-orange-400/25 flex items-center gap-1.5 transition-all text-xs h-9 px-3.5 active:scale-[0.98] ${className || ""}`}
        >
          <Plus className="h-4 w-4" />
          <span>Quick Create</span>
          <ChevronDown className="h-3.5 w-3.5 opacity-70 ml-0.5" />
        </Button>

        {dropdownOpen && (
          <div
            className="origin-top-right absolute right-0 mt-2 w-60 rounded-2xl shadow-2xl bg-[#181310]/95 backdrop-blur-2xl border border-white/10 divide-y divide-white/[0.06] z-50 animate-in fade-in-0 zoom-in-95 duration-150"
            onMouseLeave={() => setDropdownOpen(false)}
          >
            <div className="p-1.5 space-y-0.5">
              <button
                onClick={() => { setActiveModal("lead"); setDropdownOpen(false); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#E8DED5] hover:bg-orange-500/10 hover:text-orange-400 rounded-xl transition-all text-left"
              >
                <UserPlus className="h-4 w-4 text-orange-400" />
                Add Lead
              </button>
              <button
                onClick={() => { setActiveModal("student"); setDropdownOpen(false); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#E8DED5] hover:bg-emerald-500/10 hover:text-emerald-400 rounded-xl transition-all text-left"
              >
                <GraduationCap className="h-4 w-4 text-emerald-400" />
                Add Student
              </button>
              <button
                onClick={() => { setActiveModal("application"); setDropdownOpen(false); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#E8DED5] hover:bg-blue-500/10 hover:text-blue-400 rounded-xl transition-all text-left"
              >
                <FileText className="h-4 w-4 text-blue-400" />
                Add Application
              </button>
            </div>
            <div className="p-1.5 space-y-0.5">
              <button
                onClick={() => { setActiveModal("task"); setDropdownOpen(false); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#E8DED5] hover:bg-purple-500/10 hover:text-purple-400 rounded-xl transition-all text-left"
              >
                <CheckSquare className="h-4 w-4 text-purple-400" />
                Add Task / Follow-up
              </button>
              <button
                onClick={() => { setActiveModal("appointment"); setDropdownOpen(false); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#E8DED5] hover:bg-amber-500/10 hover:text-amber-400 rounded-xl transition-all text-left"
              >
                <Calendar className="h-4 w-4 text-amber-400" />
                Schedule Appointment
              </button>
              <button
                onClick={() => { setActiveModal("document"); setDropdownOpen(false); }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[#E8DED5] hover:bg-cyan-500/10 hover:text-cyan-400 rounded-xl transition-all text-left"
              >
                <Upload className="h-4 w-4 text-cyan-400" />
                Save Document (Local Vault)
              </button>
            </div>
          </div>
        )}
      </div>

      <Dialog open={activeModal !== null} onOpenChange={(open) => !open && setActiveModal(null)}>
        <DialogContent className="max-w-md sm:max-w-lg liquid-glass-hero border-white/10 rounded-2xl shadow-2xl text-[#F8F5F1] backdrop-blur-2xl">
          {activeModal === "lead" && (
            <form onSubmit={handleSubmit}>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-lg text-orange-400">
                  <UserPlus className="h-5 w-5" /> Add New Prospective Lead
                </DialogTitle>
                <DialogDescription className="text-xs text-[#897B70]">
                  Record an incoming inquiry directly to Supabase.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-3.5 py-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="firstName" className="text-xs text-[#BDB0A4]">First Name *</Label>
                    <Input id="firstName" name="firstName" required placeholder="Aarav" onChange={handleInputChange} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="lastName" className="text-xs text-[#BDB0A4]">Last Name *</Label>
                    <Input id="lastName" name="lastName" required placeholder="Mehta" onChange={handleInputChange} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="email" className="text-xs text-[#BDB0A4]">Email Address</Label>
                    <Input id="email" name="email" type="email" placeholder="aarav@example.com" onChange={handleInputChange} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="phone" className="text-xs text-[#BDB0A4]">Phone / WhatsApp *</Label>
                    <Input id="phone" name="phone" required placeholder="+91 98200..." onChange={handleInputChange} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="destination" className="text-xs text-[#BDB0A4]">Target Destination</Label>
                    <select id="destination" name="destination" onChange={handleInputChange} className="w-full rounded-xl border border-white/10 bg-[#1B1512] px-3.5 py-2 text-sm text-[#F8F5F1]">
                      <option value="United Kingdom">United Kingdom</option>
                      <option value="United States">United States</option>
                      <option value="Canada">Canada</option>
                      <option value="Australia">Australia</option>
                      <option value="Germany">Germany</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="course" className="text-xs text-[#BDB0A4]">Intended Course</Label>
                    <Input id="course" name="course" placeholder="MSc Data Science" onChange={handleInputChange} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="source" className="text-xs text-[#BDB0A4]">Lead Source</Label>
                    <select id="source" name="source" onChange={handleInputChange} className="w-full rounded-xl border border-white/10 bg-[#1B1512] px-3.5 py-2 text-sm text-[#F8F5F1]">
                      <option value="Website Inquiry">Website Form</option>
                      <option value="WhatsApp">WhatsApp</option>
                      <option value="Phone Call">Phone Call</option>
                      <option value="Walk-in">Walk-in</option>
                      <option value="Referral">Referral</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="priority" className="text-xs text-[#BDB0A4]">Priority</Label>
                    <select id="priority" name="priority" onChange={handleInputChange} className="w-full rounded-xl border border-white/10 bg-[#1B1512] px-3.5 py-2 text-sm text-[#F8F5F1]">
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                      <option value="low">Low</option>
                    </select>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setActiveModal(null)}>Cancel</Button>
                <Button type="submit" disabled={loading} className="bg-orange-500 text-white rounded-xl">
                  {loading ? "Saving..." : "Save Lead"}
                </Button>
              </DialogFooter>
            </form>
          )}

          {activeModal === "student" && (
            <form onSubmit={handleSubmit}>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-lg text-emerald-400">
                  <GraduationCap className="h-5 w-5" /> Register Student Profile
                </DialogTitle>
                <DialogDescription className="text-xs text-[#897B70]">
                  Create a student record in Supabase.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-3.5 py-4">
                <div className="space-y-1.5">
                  <Label htmlFor="stuName" className="text-xs text-[#BDB0A4]">Student Full Name *</Label>
                  <Input id="stuName" name="stuName" required placeholder="Full legal name" onChange={handleInputChange} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="stuEmail" className="text-xs text-[#BDB0A4]">Email Address *</Label>
                    <Input id="stuEmail" name="stuEmail" type="email" required placeholder="student@example.com" onChange={handleInputChange} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="stuPhone" className="text-xs text-[#BDB0A4]">Phone Number *</Label>
                    <Input id="stuPhone" name="stuPhone" required placeholder="+91 ..." onChange={handleInputChange} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="stuPassport" className="text-xs text-[#BDB0A4]">Passport Number</Label>
                  <Input id="stuPassport" name="stuPassport" placeholder="P1234567" onChange={handleInputChange} />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setActiveModal(null)}>Cancel</Button>
                <Button type="submit" disabled={loading} className="bg-emerald-500 text-white rounded-xl">
                  {loading ? "Saving..." : "Create Student"}
                </Button>
              </DialogFooter>
            </form>
          )}

          {activeModal === "application" && (
            <form onSubmit={handleSubmit}>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-lg text-blue-400">
                  <FileText className="h-5 w-5" /> Start University Application
                </DialogTitle>
              </DialogHeader>
              <div className="grid gap-3.5 py-4">
                <div className="space-y-1.5">
                  <Label className="text-xs text-[#BDB0A4]">Select Student *</Label>
                  <select name="appStudentId" value={formData.appStudentId || ""} onChange={handleInputChange} className="w-full rounded-xl border border-white/10 bg-[#1B1512] px-3.5 py-2 text-sm text-[#F8F5F1]">
                    {students.length === 0 ? <option value="">No students in Supabase yet</option> : students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-[#BDB0A4]">Select University *</Label>
                  <select name="appUniId" value={formData.appUniId || ""} onChange={handleInputChange} className="w-full rounded-xl border border-white/10 bg-[#1B1512] px-3.5 py-2 text-sm text-[#F8F5F1]">
                    {universities.length === 0 ? <option value="">No universities in Supabase yet</option> : universities.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="appCourse" className="text-xs text-[#BDB0A4]">Program / Course *</Label>
                    <Input id="appCourse" name="appCourse" required placeholder="MSc Data Science" onChange={handleInputChange} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="appIntake" className="text-xs text-[#BDB0A4]">Intake</Label>
                    <Input id="appIntake" name="appIntake" placeholder="Sept 2026" onChange={handleInputChange} />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setActiveModal(null)}>Cancel</Button>
                <Button type="submit" disabled={loading || students.length === 0 || universities.length === 0} className="bg-blue-600 text-white rounded-xl">
                  {loading ? "Adding..." : "Add to Pipeline"}
                </Button>
              </DialogFooter>
            </form>
          )}

          {activeModal === "task" && (
            <form onSubmit={handleSubmit}>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-lg text-purple-400">
                  <CheckSquare className="h-5 w-5" /> Create CRM Task
                </DialogTitle>
              </DialogHeader>
              <div className="grid gap-3.5 py-4">
                <div className="space-y-1.5">
                  <Label htmlFor="taskTitle" className="text-xs text-[#BDB0A4]">Task Title *</Label>
                  <Input id="taskTitle" name="taskTitle" required placeholder="Follow up regarding CAS letter" onChange={handleInputChange} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="taskDue" className="text-xs text-[#BDB0A4]">Due Date *</Label>
                    <Input id="taskDue" name="taskDue" type="datetime-local" required onChange={handleInputChange} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="taskPriority" className="text-xs text-[#BDB0A4]">Priority</Label>
                    <select id="taskPriority" name="taskPriority" onChange={handleInputChange} className="w-full rounded-xl border border-white/10 bg-[#1B1512] px-3.5 py-2 text-sm text-[#F8F5F1]">
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                      <option value="low">Low</option>
                    </select>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setActiveModal(null)}>Cancel</Button>
                <Button type="submit" disabled={loading} className="bg-purple-600 text-white rounded-xl">
                  {loading ? "Saving..." : "Create Task"}
                </Button>
              </DialogFooter>
            </form>
          )}

          {activeModal === "appointment" && (
            <form onSubmit={handleSubmit}>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-lg text-amber-400">
                  <Calendar className="h-5 w-5" /> Schedule Appointment
                </DialogTitle>
              </DialogHeader>
              <div className="grid gap-3.5 py-4">
                <div className="space-y-1.5">
                  <Label htmlFor="aptStudent" className="text-xs text-[#BDB0A4]">Student / Lead Name *</Label>
                  <Input id="aptStudent" name="aptStudent" required placeholder="Aarav Mehta" onChange={handleInputChange} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="aptDate" className="text-xs text-[#BDB0A4]">Date *</Label>
                    <Input id="aptDate" name="aptDate" type="date" required onChange={handleInputChange} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="aptTime" className="text-xs text-[#BDB0A4]">Time *</Label>
                    <Input id="aptTime" name="aptTime" type="time" required onChange={handleInputChange} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="aptType" className="text-xs text-[#BDB0A4]">Type</Label>
                    <select id="aptType" name="aptType" onChange={handleInputChange} className="w-full rounded-xl border border-white/10 bg-[#1B1512] px-3.5 py-2 text-sm text-[#F8F5F1]">
                      <option value="Initial Counselling">Initial Counselling</option>
                      <option value="University Shortlisting">University Shortlisting</option>
                      <option value="Visa Interview Prep">Visa Interview Prep</option>
                      <option value="Parent Consultation">Parent Consultation</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="aptMode" className="text-xs text-[#BDB0A4]">Mode</Label>
                    <select id="aptMode" name="aptMode" onChange={handleInputChange} className="w-full rounded-xl border border-white/10 bg-[#1B1512] px-3.5 py-2 text-sm text-[#F8F5F1]">
                      <option value="Office In-Person">Office In-Person</option>
                      <option value="Zoom Video">Zoom Video</option>
                      <option value="Phone Call">Phone Call</option>
                    </select>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setActiveModal(null)}>Cancel</Button>
                <Button type="submit" disabled={loading} className="bg-amber-500 text-white rounded-xl">
                  {loading ? "Booking..." : "Schedule"}
                </Button>
              </DialogFooter>
            </form>
          )}

          {activeModal === "document" && (
            <form onSubmit={handleSubmit}>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-lg text-cyan-400">
                  <Upload className="h-5 w-5" /> Save Document to Local Vault
                </DialogTitle>
                <DialogDescription className="text-xs text-[#897B70]">
                  Raw file is written to your laptop SSD; metadata syncs to Supabase.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-3.5 py-4">
                <div className="space-y-1.5">
                  <Label className="text-xs text-[#BDB0A4]">Student *</Label>
                  <select name="docStudentId" value={formData.docStudentId || ""} onChange={handleInputChange} className="w-full rounded-xl border border-white/10 bg-[#1B1512] px-3.5 py-2 text-sm text-[#F8F5F1]">
                    {students.length === 0 ? <option value="">No students in Supabase yet</option> : students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-[#BDB0A4]">Category *</Label>
                  <select name="docCategory" value={formData.docCategory || "Passport"} onChange={handleInputChange} className="w-full rounded-xl border border-white/10 bg-[#1B1512] px-3.5 py-2 text-sm text-[#F8F5F1]">
                    <option value="Passport">Passport</option>
                    <option value="Academic transcripts">Academic transcripts</option>
                    <option value="English test">English test</option>
                    <option value="Financial documents">Financial documents</option>
                    <option value="SOP">SOP / LOR</option>
                    <option value="Visa documents">Visa documents</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-[#BDB0A4]">Choose File *</Label>
                  <Input type="file" required onChange={(e) => setDocFile(e.target.files?.[0] || null)} className="cursor-pointer file:text-orange-400" />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setActiveModal(null)}>Cancel</Button>
                <Button type="submit" disabled={loading || students.length === 0} className="bg-cyan-600 text-white rounded-xl">
                  {loading ? "Saving..." : "Save Locally"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
