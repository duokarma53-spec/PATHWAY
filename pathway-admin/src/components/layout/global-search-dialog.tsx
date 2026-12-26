"use client"

import * as React from "react"
import { Search, Users, GraduationCap, FileText, Landmark, CheckSquare, ArrowRight, X } from "lucide-react"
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

export function GlobalSearchDialog({ open, onOpenChange }: GlobalSearchDialogProps) {
  const [query, setQuery] = React.useState("")
  const [liveLeads, setLiveLeads] = React.useState<LiveLeadSearchResult[]>([])
  const [liveStudents, setLiveStudents] = React.useState<LiveStudentSearchResult[]>([])
  const [liveApps, setLiveApps] = React.useState<LiveAppSearchResult[]>([])
  const [liveUnis, setLiveUnis] = React.useState<LiveUniSearchResult[]>([])
  const [liveTasks, setLiveTasks] = React.useState<LiveTaskSearchResult[]>([])
  const router = useRouter()

  React.useEffect(() => {
    if (!open) return
    const supabase = createClient()
    Promise.all([
      supabase.from("leads").select("id, full_name, email, course, destination, status").limit(50),
      supabase.from("students").select("id, first_name, last_name, email, status, target_country, career_goals").limit(50),
      supabase.from("applications").select("id, application_ref, course_name, intake_term, status, students(first_name, last_name), universities(name)").limit(50),
      supabase.from("universities").select("id, name, country, city, global_ranking, tuition_range").limit(50),
      supabase.from("tasks").select("id, title, priority, profiles(full_name), students(first_name, last_name)").limit(50),
    ]).then(([leadsRes, studentsRes, appsRes, unisRes, tasksRes]) => {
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
            studentName: a.students ? `${a.students.first_name || ""} ${a.students.last_name || ""}`.trim() : "Student",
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
            entityName: t.students ? `${t.students.first_name || ""} ${t.students.last_name || ""}`.trim() : "CRM",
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
    ? liveLeads.filter(l =>
        l.name.toLowerCase().includes(cleanQuery) ||
        l.email.toLowerCase().includes(cleanQuery) ||
        l.course.toLowerCase().includes(cleanQuery) ||
        l.leadCode.toLowerCase().includes(cleanQuery)
      ).slice(0, 3)
    : []

  const matchedStudents = cleanQuery
    ? liveStudents.filter(s =>
        s.name.toLowerCase().includes(cleanQuery) ||
        s.email.toLowerCase().includes(cleanQuery) ||
        s.studentCode.toLowerCase().includes(cleanQuery) ||
        s.destination.toLowerCase().includes(cleanQuery)
      ).slice(0, 3)
    : []

  const matchedApplications = cleanQuery
    ? liveApps.filter(a =>
        a.university.toLowerCase().includes(cleanQuery) ||
        a.studentName.toLowerCase().includes(cleanQuery) ||
        a.course.toLowerCase().includes(cleanQuery) ||
        a.applicationCode.toLowerCase().includes(cleanQuery)
      ).slice(0, 3)
    : []

  const matchedUniversities = cleanQuery
    ? liveUnis.filter(u =>
        u.name.toLowerCase().includes(cleanQuery) ||
        u.country.toLowerCase().includes(cleanQuery) ||
        u.city.toLowerCase().includes(cleanQuery)
      ).slice(0, 3)
    : []

  const matchedTasks = cleanQuery
    ? liveTasks.filter(t =>
        t.title.toLowerCase().includes(cleanQuery) ||
        t.entityName.toLowerCase().includes(cleanQuery)
      ).slice(0, 3)
    : []

  const hasResults =
    matchedLeads.length > 0 ||
    matchedStudents.length > 0 ||
    matchedApplications.length > 0 ||
    matchedUniversities.length > 0 ||
    matchedTasks.length > 0

  const handleSelect = (href: string) => {
    onOpenChange(false)
    setQuery("")
    router.push(href)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-0 overflow-hidden bg-[#1E130D] border border-[rgba(246,215,176,0.28)] rounded-[28px] text-[#FBF3EA] shadow-[inset_0_1.5px_0_rgba(251,243,234,0.28),0_28px_60px_-16px_rgba(8,4,2,0.92)]">
        <div className="flex items-center px-5 py-4 border-b border-[rgba(246,215,176,0.14)] gap-3">
          <Search className="h-5 w-5 text-[#F4A261] shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search leads, students, applications, universities, tasks..."
            className="flex-1 bg-transparent border-0 text-sm md:text-base text-[#FBF3EA] placeholder:text-[#C9B5A6] outline-none font-medium"
            autoFocus
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="p-1.5 rounded-[9999px] text-[#C9B5A6] hover:text-[#FBF3EA] hover:bg-[rgba(246,215,176,0.12)]"
              aria-label="Clear query"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <span className="text-[11px] tabular-nums bg-[rgba(20,13,10,0.72)] text-[#F6D7B0] px-2.5 py-0.5 rounded-[9999px] border border-[rgba(246,215,176,0.2)]">
            ESC
          </span>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3 custom-scrollbar divide-y divide-[rgba(246,215,176,0.12)]">
          {!cleanQuery && (
            <div className="py-10 text-center text-[#C9B5A6] space-y-2">
              <Search className="h-8 w-8 mx-auto opacity-45 text-[#F4A261]" />
              <p className="text-sm font-medium text-[#FBF3EA]">Quick search across Supabase CRM records</p>
              <p className="text-xs text-[#C9B5A6]">
                Try searching for student names, email addresses, university names, or tasks
              </p>
            </div>
          )}

          {cleanQuery && !hasResults && (
            <div className="py-10 text-center text-[var(--ds-text-secondary)]">
              <p className="text-sm font-medium text-[var(--ds-text-secondary)]">No results found for &quot;{query}&quot;</p>
              <p className="text-xs mt-1 text-[var(--ds-text-secondary)]">Try searching by country, email, or university.</p>
            </div>
          )}

          {matchedLeads.length > 0 && (
            <div className="py-2.5">
              <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-bold text-[var(--ds-text-secondary)]">
                <Users className="h-3.5 w-3.5 text-primary" /> Leads ({matchedLeads.length})
              </div>
              <div className="space-y-1">
                {matchedLeads.map(l => (
                  <button
                    key={l.id}
                    onClick={() => handleSelect(`/leads/${l.id}`)}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-[8px] hover:bg-primary/10 transition-colors group"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[var(--ds-text)] group-hover:text-primary transition-colors flex items-center gap-2">
                        {l.name}
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-[var(--ds-bg)] text-[var(--ds-text-secondary)] tabular-nums">
                          {l.leadCode}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-[4px] bg-primary/15 text-primary font-medium">
                          {l.status}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--ds-text-secondary)] mt-0.5">
                        {l.course} • {l.preferredDestination} • {l.email}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[var(--ds-text-secondary)] group-hover:text-primary transition-colors" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedStudents.length > 0 && (
            <div className="py-2.5">
              <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-bold text-[var(--ds-text-secondary)]">
                <GraduationCap className="h-3.5 w-3.5 text-[var(--ds-success)]" /> Students ({matchedStudents.length})
              </div>
              <div className="space-y-1">
                {matchedStudents.map(s => (
                  <button
                    key={s.id}
                    onClick={() => handleSelect(`/students/${s.id}`)}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-[8px] hover:bg-[var(--ds-success-subtle)] transition-colors group"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[var(--ds-text)] group-hover:text-[var(--ds-success)] transition-colors flex items-center gap-2">
                        {s.name}
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-[var(--ds-bg)] text-[var(--ds-text-secondary)] tabular-nums">
                          {s.studentCode}
                        </span>
                        <span className="text-[10px] px-2 py-0.5 rounded-[4px] bg-[var(--ds-success-subtle)] text-[var(--ds-success)] font-medium">
                          {s.status}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--ds-text-secondary)] mt-0.5">
                        {s.course} • {s.destination} • {s.email}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[var(--ds-text-secondary)] group-hover:text-[var(--ds-success)] transition-colors" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedApplications.length > 0 && (
            <div className="py-2.5">
              <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-bold text-[var(--ds-text-secondary)]">
                <FileText className="h-3.5 w-3.5 text-[var(--ds-accent)]" /> Applications ({matchedApplications.length})
              </div>
              <div className="space-y-1">
                {matchedApplications.map(a => (
                  <button
                    key={a.id}
                    onClick={() => handleSelect(`/applications`)}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-[8px] hover:bg-[var(--ds-accent-subtle)] transition-colors group"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[var(--ds-text)] group-hover:text-[var(--ds-accent)] transition-colors flex items-center gap-2">
                        {a.university}
                        <span className="text-[10px] px-2 py-0.5 rounded-[4px] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] font-medium">
                          {a.status}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--ds-text-secondary)] mt-0.5">
                        {a.studentName} • {a.course} ({a.intake})
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[var(--ds-text-secondary)] group-hover:text-[var(--ds-accent)] transition-colors" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedUniversities.length > 0 && (
            <div className="py-2.5">
              <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-bold text-[var(--ds-text-secondary)]">
                <Landmark className="h-3.5 w-3.5 text-[var(--ds-accent)]" /> Universities ({matchedUniversities.length})
              </div>
              <div className="space-y-1">
                {matchedUniversities.map(u => (
                  <button
                    key={u.id}
                    onClick={() => handleSelect(`/universities`)}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-[8px] hover:bg-primary/10 transition-colors group"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[var(--ds-text)] group-hover:text-[var(--ds-accent)] transition-colors flex items-center gap-2">
                        {u.name}
                        <span className="text-[10px] text-[var(--ds-text-secondary)]">#{u.ranking} Global</span>
                      </div>
                      <div className="text-xs text-[var(--ds-text-secondary)] mt-0.5">
                        {u.city}, {u.country} • {u.tuitionRange}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[var(--ds-text-secondary)] group-hover:text-[var(--ds-accent)] transition-colors" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedTasks.length > 0 && (
            <div className="py-2.5">
              <div className="px-2 pb-1.5 flex items-center gap-2 text-[11px] font-bold text-[var(--ds-text-secondary)]">
                <CheckSquare className="h-3.5 w-3.5 text-[var(--ds-accent)]" /> Tasks ({matchedTasks.length})
              </div>
              <div className="space-y-1">
                {matchedTasks.map(t => (
                  <button
                    key={t.id}
                    onClick={() => handleSelect(`/tasks`)}
                    className="w-full text-left flex items-center justify-between p-2.5 rounded-[8px] hover:bg-[var(--ds-accent-subtle)] transition-colors group"
                  >
                    <div>
                      <div className="text-sm font-semibold text-[var(--ds-text)] group-hover:text-[var(--ds-accent)] transition-colors flex items-center gap-2">
                        {t.title}
                        <span className="text-[10px] px-2 py-0.5 rounded-[4px] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] font-medium">
                          {t.priority}
                        </span>
                      </div>
                      <div className="text-xs text-[var(--ds-text-secondary)] mt-0.5">
                        Assigned to {t.assignedStaff} • {t.entityName}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[var(--ds-text-secondary)] group-hover:text-[var(--ds-accent)] transition-colors" />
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
