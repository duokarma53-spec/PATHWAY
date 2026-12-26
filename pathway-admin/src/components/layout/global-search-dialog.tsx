"use client"

import * as React from "react"
import {
  Search,
  Users,
  GraduationCap,
  FileText,
  Landmark,
  CheckSquare,
  CreditCard,
  Calendar,
  ArrowRight,
  X,
} from "lucide-react"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"

interface GlobalSearchDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

interface LiveLeadSearchResult {
  id: string
  name: string
  email: string
  course: string
  leadCode: string
  status: string
  preferredDestination: string
}

interface LiveStudentSearchResult {
  id: string
  name: string
  email: string
  studentCode: string
  status: string
  destination: string
  course: string
}

interface LiveAppSearchResult {
  id: string
  university: string
  studentName: string
  course: string
  intake: string
  status: string
  applicationCode: string
}

interface LiveUniSearchResult {
  id: string
  name: string
  country: string
  city: string
  ranking: number
  tuitionRange: string
}

interface LiveTaskSearchResult {
  id: string
  title: string
  priority: string
  assignedStaff: string
  entityName: string
}

interface LivePaymentSearchResult {
  id: string
  invoiceRef: string
  studentName: string
  service: string
  totalAmount: number
  status: string
}

interface LiveSessionSearchResult {
  id: string
  type: string
  studentName: string
  mode: string
  status: string
}

export function GlobalSearchDialog({ open, onOpenChange }: GlobalSearchDialogProps) {
  const [query, setQuery] = React.useState("")
  const [liveLeads, setLiveLeads] = React.useState<LiveLeadSearchResult[]>([])
  const [liveStudents, setLiveStudents] = React.useState<LiveStudentSearchResult[]>([])
  const [liveApps, setLiveApps] = React.useState<LiveAppSearchResult[]>([])
  const [liveUnis, setLiveUnis] = React.useState<LiveUniSearchResult[]>([])
  const [liveTasks, setLiveTasks] = React.useState<LiveTaskSearchResult[]>([])
  const [livePayments, setLivePayments] = React.useState<LivePaymentSearchResult[]>([])
  const [liveSessions, setLiveSessions] = React.useState<LiveSessionSearchResult[]>([])
  const router = useRouter()

  React.useEffect(() => {
    if (!open) return
    const supabase = createClient()
    Promise.all([
      supabase.from("leads").select("id, full_name, email, course, destination, status").limit(50),
      supabase
        .from("students")
        .select("id, first_name, last_name, email, status, target_country, career_goals")
        .limit(50),
      supabase
        .from("applications")
        .select(
          "id, application_ref, course_name, intake_term, status, students(first_name, last_name), universities(name)"
        )
        .limit(50),
      supabase
        .from("universities")
        .select("id, name, country, city, global_ranking, tuition_range")
        .limit(50),
      supabase
        .from("tasks")
        .select("id, title, priority, profiles(full_name), students(first_name, last_name)")
        .limit(50),
      supabase
        .from("payments")
        .select("id, invoice_ref, service_description, total_amount, status, students(first_name, last_name)")
        .limit(50),
      supabase
        .from("appointments")
        .select("id, appointment_type, mode, status, students(first_name, last_name), leads(full_name)")
        .limit(40),
    ]).then(([leadsRes, studentsRes, appsRes, unisRes, tasksRes, payRes, apptRes]) => {
      if (leadsRes.data) {
        setLiveLeads(
          leadsRes.data.map((r) => ({
            id: r.id,
            name: r.full_name || "Prospective Student",
            email: r.email || "",
            course: r.course || r.destination || "Higher Education",
            leadCode: `LD-${String(r.id || "").replace(/-/g, "").slice(0, 4).toUpperCase()}`,
            status: r.status || "New",
            preferredDestination: r.destination || "Study Abroad",
          }))
        )
      }
      if (studentsRes.data) {
        setLiveStudents(
          studentsRes.data.map((s) => ({
            id: s.id,
            name: `${s.first_name || ""} ${s.last_name || ""}`.trim() || "Student",
            email: s.email || "",
            studentCode: `STU-${String(s.id || "").replace(/-/g, "").slice(0, 4).toUpperCase()}`,
            status: s.status || "Active",
            destination: s.target_country || "Study Abroad",
            course: s.career_goals || "Higher Education",
          }))
        )
      }
      if (appsRes.data) {
        setLiveApps(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          appsRes.data.map((a: any) => ({
            id: a.id,
            university: a.universities?.name || "University",
            studentName: a.students
              ? `${a.students.first_name || ""} ${a.students.last_name || ""}`.trim()
              : "Student",
            course: a.course_name || "",
            intake: a.intake_term || "",
            status: a.status || "",
            applicationCode: a.application_ref || "",
          }))
        )
      }
      if (unisRes.data) {
        setLiveUnis(
          unisRes.data.map((u) => ({
            id: u.id,
            name: u.name || "",
            country: u.country || "",
            city: u.city || "",
            ranking: Number(u.global_ranking || 0),
            tuitionRange: u.tuition_range || "",
          }))
        )
      }
      if (tasksRes.data) {
        setLiveTasks(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          tasksRes.data.map((t: any) => ({
            id: t.id,
            title: t.title || "",
            priority: t.priority || "medium",
            assignedStaff: t.profiles?.full_name || "Staff",
            entityName: t.students
              ? `${t.students.first_name || ""} ${t.students.last_name || ""}`.trim()
              : "CRM",
          }))
        )
      }
      if (payRes.data) {
        setLivePayments(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          payRes.data.map((p: any) => ({
            id: p.id,
            invoiceRef: p.invoice_ref || "Invoice",
            studentName: p.students
              ? `${p.students.first_name || ""} ${p.students.last_name || ""}`.trim()
              : "Student",
            service: p.service_description || "Advisory Service",
            totalAmount: Number(p.total_amount || 0),
            status: p.status || "pending",
          }))
        )
      }
      if (apptRes.data) {
        setLiveSessions(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          apptRes.data.map((a: any) => ({
            id: a.id,
            type: a.appointment_type || "Counselling",
            studentName: a.students
              ? `${a.students.first_name || ""} ${a.students.last_name || ""}`.trim()
              : a.leads?.full_name || "Client",
            mode: a.mode || "Office In-Person",
            status: a.status || "scheduled",
          }))
        )
      }
    })
  }, [open])

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault()
        onOpenChange(true)
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [onOpenChange])

  const cleanQuery = query.toLowerCase().trim()

  const matchedLeads = cleanQuery
    ? liveLeads
        .filter(
          (l) =>
            l.name.toLowerCase().includes(cleanQuery) ||
            l.email.toLowerCase().includes(cleanQuery) ||
            l.course.toLowerCase().includes(cleanQuery) ||
            l.leadCode.toLowerCase().includes(cleanQuery)
        )
        .slice(0, 3)
    : []

  const matchedStudents = cleanQuery
    ? liveStudents
        .filter(
          (s) =>
            s.name.toLowerCase().includes(cleanQuery) ||
            s.email.toLowerCase().includes(cleanQuery) ||
            s.studentCode.toLowerCase().includes(cleanQuery) ||
            s.destination.toLowerCase().includes(cleanQuery)
        )
        .slice(0, 3)
    : []

  const matchedApplications = cleanQuery
    ? liveApps
        .filter(
          (a) =>
            a.university.toLowerCase().includes(cleanQuery) ||
            a.studentName.toLowerCase().includes(cleanQuery) ||
            a.course.toLowerCase().includes(cleanQuery) ||
            a.applicationCode.toLowerCase().includes(cleanQuery)
        )
        .slice(0, 3)
    : []

  const matchedTasks = cleanQuery
    ? liveTasks
        .filter(
          (t) =>
            t.title.toLowerCase().includes(cleanQuery) ||
            t.entityName.toLowerCase().includes(cleanQuery)
        )
        .slice(0, 3)
    : []

  const matchedPayments = cleanQuery
    ? livePayments
        .filter(
          (p) =>
            p.invoiceRef.toLowerCase().includes(cleanQuery) ||
            p.studentName.toLowerCase().includes(cleanQuery) ||
            p.service.toLowerCase().includes(cleanQuery) ||
            p.status.toLowerCase().includes(cleanQuery)
        )
        .slice(0, 3)
    : []

  const matchedSessions = cleanQuery
    ? liveSessions
        .filter(
          (s) =>
            s.studentName.toLowerCase().includes(cleanQuery) ||
            s.type.toLowerCase().includes(cleanQuery) ||
            s.mode.toLowerCase().includes(cleanQuery)
        )
        .slice(0, 3)
    : []

  const matchedUniversities = cleanQuery
    ? liveUnis
        .filter(
          (u) =>
            u.name.toLowerCase().includes(cleanQuery) ||
            u.country.toLowerCase().includes(cleanQuery) ||
            u.city.toLowerCase().includes(cleanQuery)
        )
        .slice(0, 3)
    : []

  const hasResults =
    matchedLeads.length > 0 ||
    matchedStudents.length > 0 ||
    matchedApplications.length > 0 ||
    matchedTasks.length > 0 ||
    matchedPayments.length > 0 ||
    matchedSessions.length > 0 ||
    matchedUniversities.length > 0

  const handleSelect = (href: string) => {
    onOpenChange(false)
    setQuery("")
    router.push(href)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-0 overflow-hidden bg-[#21130E] border border-[rgba(245,238,231,0.16)] rounded-[18px] text-[#F5EEE7] shadow-[0_24px_56px_-14px_rgba(6,3,2,0.92)]">
        <div className="flex items-center px-4 py-3.5 border-b border-[rgba(245,238,231,0.1)] gap-3">
          <Search className="h-4 w-4 text-[#F28A35] shrink-0" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search students, enquiries, applications, follow-ups, payments..."
            className="flex-1 bg-transparent border-0 text-sm text-[#F5EEE7] placeholder:text-[#B9A99D] outline-none font-medium"
            autoFocus
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="p-1.5 rounded-[8px] text-[#B9A99D] hover:text-[#F5EEE7] hover:bg-[rgba(245,238,231,0.08)]"
              aria-label="Clear query"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <span className="text-[11px] tabular-nums bg-[#140D0A] text-[#B9A99D] px-2 py-0.5 rounded-[6px] border border-[rgba(245,238,231,0.14)]">
            ESC
          </span>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3 custom-scrollbar divide-y divide-[rgba(245,238,231,0.08)]">
          {!cleanQuery && (
            <div className="py-10 text-center text-[#B9A99D] space-y-2">
              <Search className="h-7 w-7 mx-auto opacity-50 text-[#F28A35]" />
              <p className="text-sm font-medium text-[#F5EEE7]">
                Search across live Pathway CRM records
              </p>
              <p className="text-xs text-[#B9A99D]">
                Type a student name, enquiry, invoice reference, university, or follow-up task
              </p>
            </div>
          )}

          {cleanQuery && !hasResults && (
            <div className="py-10 text-center text-[#B9A99D]">
              <p className="text-sm font-medium text-[#F5EEE7]">
                No results found for &quot;{query}&quot;
              </p>
              <p className="text-xs mt-1 text-[#B9A99D]">
                Try searching by student name, country, invoice ref, or university.
              </p>
            </div>
          )}

          {matchedStudents.length > 0 && (
            <div className="py-2">
              <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#B9A99D]">
                <GraduationCap className="h-3.5 w-3.5 text-[#58B987]" /> Students ({matchedStudents.length})
              </div>
              <div className="space-y-1">
                {matchedStudents.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelect(`/students/${s.id}`)}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-[10px] hover:bg-[rgba(245,238,231,0.06)] transition-colors group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F5EEE7] group-hover:text-[#F28A35] transition-colors flex items-center gap-2">
                        <span>{s.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#140D0A] text-[#B9A99D] tabular-nums">
                          {s.studentCode}
                        </span>
                      </div>
                      <div className="text-xs text-[#B9A99D] mt-0.5 truncate">
                        {s.course} • {s.destination} • {s.email}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#B9A99D] group-hover:text-[#F28A35] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedLeads.length > 0 && (
            <div className="py-2">
              <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#B9A99D]">
                <Users className="h-3.5 w-3.5 text-[#F28A35]" /> Enquiries ({matchedLeads.length})
              </div>
              <div className="space-y-1">
                {matchedLeads.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => handleSelect(`/leads/${l.id}`)}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-[10px] hover:bg-[rgba(245,238,231,0.06)] transition-colors group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F5EEE7] group-hover:text-[#F28A35] transition-colors flex items-center gap-2">
                        <span>{l.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#140D0A] text-[#B9A99D] tabular-nums">
                          {l.leadCode}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-[rgba(242,138,53,0.16)] text-[#F28A35] font-medium">
                          {l.status}
                        </span>
                      </div>
                      <div className="text-xs text-[#B9A99D] mt-0.5 truncate">
                        {l.course} • {l.preferredDestination} • {l.email || "No email"}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#B9A99D] group-hover:text-[#F28A35] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedApplications.length > 0 && (
            <div className="py-2">
              <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#B9A99D]">
                <FileText className="h-3.5 w-3.5 text-[#A6754B]" /> Applications ({matchedApplications.length})
              </div>
              <div className="space-y-1">
                {matchedApplications.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => handleSelect(`/applications/${a.id}`)}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-[10px] hover:bg-[rgba(245,238,231,0.06)] transition-colors group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F5EEE7] group-hover:text-[#F28A35] transition-colors flex items-center gap-2">
                        <span>{a.university}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-[rgba(166,117,75,0.18)] text-[#F5EEE7] font-medium">
                          {a.applicationCode}
                        </span>
                      </div>
                      <div className="text-xs text-[#B9A99D] mt-0.5 truncate">
                        {a.studentName} • {a.course} ({a.intake})
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#B9A99D] group-hover:text-[#F28A35] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedTasks.length > 0 && (
            <div className="py-2">
              <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#B9A99D]">
                <CheckSquare className="h-3.5 w-3.5 text-[#F2B05E]" /> Follow-ups ({matchedTasks.length})
              </div>
              <div className="space-y-1">
                {matchedTasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelect(`/tasks`)}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-[10px] hover:bg-[rgba(245,238,231,0.06)] transition-colors group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F5EEE7] group-hover:text-[#F28A35] transition-colors flex items-center gap-2">
                        <span>{t.title}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-[rgba(242,176,94,0.14)] text-[#F2B05E] font-medium">
                          {t.priority}
                        </span>
                      </div>
                      <div className="text-xs text-[#B9A99D] mt-0.5 truncate">
                        Assigned to {t.assignedStaff} • {t.entityName}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#B9A99D] group-hover:text-[#F28A35] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedPayments.length > 0 && (
            <div className="py-2">
              <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#B9A99D]">
                <CreditCard className="h-3.5 w-3.5 text-[#F28A35]" /> Payments ({matchedPayments.length})
              </div>
              <div className="space-y-1">
                {matchedPayments.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelect(`/payments`)}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-[10px] hover:bg-[rgba(245,238,231,0.06)] transition-colors group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F5EEE7] group-hover:text-[#F28A35] transition-colors flex items-center gap-2">
                        <span>{p.invoiceRef}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-[rgba(245,238,231,0.08)] text-[#B9A99D] font-medium capitalize">
                          {p.status}
                        </span>
                      </div>
                      <div className="text-xs text-[#B9A99D] mt-0.5 truncate tabular-nums">
                        {p.studentName} • {p.service} • ₹{p.totalAmount.toLocaleString("en-IN")}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#B9A99D] group-hover:text-[#F28A35] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedSessions.length > 0 && (
            <div className="py-2">
              <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#B9A99D]">
                <Calendar className="h-3.5 w-3.5 text-[#A6754B]" /> Sessions ({matchedSessions.length})
              </div>
              <div className="space-y-1">
                {matchedSessions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelect(`/appointments`)}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-[10px] hover:bg-[rgba(245,238,231,0.06)] transition-colors group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F5EEE7] group-hover:text-[#F28A35] transition-colors">
                        {s.studentName} — {s.type}
                      </div>
                      <div className="text-xs text-[#B9A99D] mt-0.5">
                        {s.mode} • {s.status}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#B9A99D] group-hover:text-[#F28A35] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedUniversities.length > 0 && (
            <div className="py-2">
              <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#B9A99D]">
                <Landmark className="h-3.5 w-3.5 text-[#A6754B]" /> Universities ({matchedUniversities.length})
              </div>
              <div className="space-y-1">
                {matchedUniversities.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleSelect(`/universities`)}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-[10px] hover:bg-[rgba(245,238,231,0.06)] transition-colors group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#F5EEE7] group-hover:text-[#F28A35] transition-colors flex items-center gap-2">
                        <span>{u.name}</span>
                        <span className="text-[10px] text-[#B9A99D]">#{u.ranking} Global</span>
                      </div>
                      <div className="text-xs text-[#B9A99D] mt-0.5 truncate">
                        {u.city}, {u.country} • {u.tuitionRange}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#B9A99D] group-hover:text-[#F28A35] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
