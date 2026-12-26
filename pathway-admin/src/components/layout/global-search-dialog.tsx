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
      <DialogContent className="glass-overlay max-w-2xl p-0 overflow-hidden rounded-[24px] text-[#33312E]">
        <div className="flex items-center px-4 py-3.5 border-b border-[#8F8270]/20 bg-white/30 gap-3 pr-12">
          <Search className="h-4 w-4 text-[#E99445] shrink-0" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search students, enquiries, applications, follow-ups, payments..."
            className="flex-1 bg-transparent border-0 text-sm text-[#33312E] placeholder:text-[#77736C] outline-none font-medium"
            autoFocus
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="p-1.5 rounded-full text-[#77736C] hover:text-[#33312E] hover:bg-white/50"
              aria-label="Clear query"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <span className="text-[11px] tabular-nums bg-white/60 text-[#77736C] px-2 py-0.5 rounded-full border border-[#8F8270]/25">
            ESC
          </span>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3 custom-scrollbar divide-y divide-[#8F8270]/15">
          {!cleanQuery && (
            <div className="py-10 text-center text-[#77736C] space-y-2">
              <Search className="h-7 w-7 mx-auto opacity-55 text-[#E99445]" />
              <p className="text-sm font-medium text-[#33312E]">
                Search across live Pathway CRM records
              </p>
              <p className="text-xs text-[#77736C]">
                Type a student name, enquiry, invoice reference, university, or follow-up task
              </p>
            </div>
          )}

          {cleanQuery && !hasResults && (
            <div className="py-10 text-center text-[#77736C]">
              <p className="text-sm font-medium text-[#33312E]">
                No results found for &quot;{query}&quot;
              </p>
              <p className="text-xs mt-1 text-[#77736C]">
                Try searching by student name, country, invoice ref, or university.
              </p>
            </div>
          )}

          {matchedStudents.length > 0 && (
            <div className="py-2">
              <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#77736C]">
                <GraduationCap className="h-3.5 w-3.5 text-[#59AD58]" /> Students ({matchedStudents.length})
              </div>
              <div className="space-y-1">
                {matchedStudents.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelect(`/students/${s.id}`)}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-[12px] hover:bg-white/55 transition-colors group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#33312E] group-hover:text-[#B45D14] transition-colors flex items-center gap-2">
                        <span>{s.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/70 border border-[#8F8270]/20 text-[#77736C] tabular-nums">
                          {s.studentCode}
                        </span>
                      </div>
                      <div className="text-xs text-[#77736C] mt-0.5 truncate">
                        {s.course} • {s.destination} • {s.email}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#77736C] group-hover:text-[#E99445] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedLeads.length > 0 && (
            <div className="py-2">
              <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#77736C]">
                <Users className="h-3.5 w-3.5 text-[#E99445]" /> Enquiries ({matchedLeads.length})
              </div>
              <div className="space-y-1">
                {matchedLeads.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => handleSelect(`/leads/${l.id}`)}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-[12px] hover:bg-white/55 transition-colors group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#33312E] group-hover:text-[#B45D14] transition-colors flex items-center gap-2">
                        <span>{l.name}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/70 border border-[#8F8270]/20 text-[#77736C] tabular-nums">
                          {l.leadCode}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E99445]/18 text-[#B45D14] font-medium">
                          {l.status}
                        </span>
                      </div>
                      <div className="text-xs text-[#77736C] mt-0.5 truncate">
                        {l.course} • {l.preferredDestination} • {l.email || "No email"}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#77736C] group-hover:text-[#E99445] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedApplications.length > 0 && (
            <div className="py-2">
              <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#77736C]">
                <FileText className="h-3.5 w-3.5 text-[#2876C5]" /> Applications ({matchedApplications.length})
              </div>
              <div className="space-y-1">
                {matchedApplications.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => handleSelect(`/applications/${a.id}`)}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-[12px] hover:bg-white/55 transition-colors group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#33312E] group-hover:text-[#B45D14] transition-colors flex items-center gap-2">
                        <span>{a.university}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#2876C5]/14 text-[#1E5B9A] font-medium">
                          {a.applicationCode}
                        </span>
                      </div>
                      <div className="text-xs text-[#77736C] mt-0.5 truncate">
                        {a.studentName} • {a.course} ({a.intake})
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#77736C] group-hover:text-[#E99445] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedTasks.length > 0 && (
            <div className="py-2">
              <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#77736C]">
                <CheckSquare className="h-3.5 w-3.5 text-[#B5761D]" /> Follow-ups ({matchedTasks.length})
              </div>
              <div className="space-y-1">
                {matchedTasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelect(`/tasks`)}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-[12px] hover:bg-white/55 transition-colors group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#33312E] group-hover:text-[#B45D14] transition-colors flex items-center gap-2">
                        <span>{t.title}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#D8A65E]/20 text-[#8B5912] font-medium">
                          {t.priority}
                        </span>
                      </div>
                      <div className="text-xs text-[#77736C] mt-0.5 truncate">
                        Assigned to {t.assignedStaff} • {t.entityName}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#77736C] group-hover:text-[#E99445] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedPayments.length > 0 && (
            <div className="py-2">
              <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#77736C]">
                <CreditCard className="h-3.5 w-3.5 text-[#2876C5]" /> Payments ({matchedPayments.length})
              </div>
              <div className="space-y-1">
                {matchedPayments.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelect(`/payments`)}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-[12px] hover:bg-white/55 transition-colors group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#33312E] group-hover:text-[#B45D14] transition-colors flex items-center gap-2">
                        <span>{p.invoiceRef}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/70 border border-[#8F8270]/20 text-[#77736C] font-medium capitalize">
                          {p.status}
                        </span>
                      </div>
                      <div className="text-xs text-[#77736C] mt-0.5 truncate tabular-nums">
                        {p.studentName} • {p.service} • ₹{p.totalAmount.toLocaleString("en-IN")}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#77736C] group-hover:text-[#E99445] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedSessions.length > 0 && (
            <div className="py-2">
              <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#77736C]">
                <Calendar className="h-3.5 w-3.5 text-[#E99445]" /> Sessions ({matchedSessions.length})
              </div>
              <div className="space-y-1">
                {matchedSessions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelect(`/appointments`)}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-[12px] hover:bg-white/55 transition-colors group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#33312E] group-hover:text-[#B45D14] transition-colors">
                        {s.studentName} — {s.type}
                      </div>
                      <div className="text-xs text-[#77736C] mt-0.5">
                        {s.mode} • {s.status}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#77736C] group-hover:text-[#E99445] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedUniversities.length > 0 && (
            <div className="py-2">
              <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#77736C]">
                <Landmark className="h-3.5 w-3.5 text-[#59AD58]" /> Universities ({matchedUniversities.length})
              </div>
              <div className="space-y-1">
                {matchedUniversities.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleSelect(`/universities`)}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-[12px] hover:bg-white/55 transition-colors group cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#33312E] group-hover:text-[#B45D14] transition-colors flex items-center gap-2">
                        <span>{u.name}</span>
                        <span className="text-[10px] text-[#77736C]">#{u.ranking} Global</span>
                      </div>
                      <div className="text-xs text-[#77736C] mt-0.5 truncate">
                        {u.city}, {u.country} • {u.tuitionRange}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#77736C] group-hover:text-[#E99445] shrink-0" />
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
