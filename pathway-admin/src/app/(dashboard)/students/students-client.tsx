"use client"

import * as React from "react"
import { NativeSelect } from "@/components/ui/select"
import {
  Search,
  Filter,
  Download,
  GraduationCap,
  Calendar,
  FileText,
  Phone,
  MessageCircle,
  ExternalLink,
  ChevronRight,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Trash2,
  Globe,
  Sparkles
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { StatusBadge, StudentStatus } from "@/components/ui/status-badge"
import type { Student } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import Link from "next/link"
import { toast } from "sonner"
import { CRMQuickActions } from "@/components/actions/crm-quick-actions"

const DB_STATUS_TO_UI: Record<string, Student["status"]> = {
  active: "Application",
  enrolled: "Enrolled",
  visa_approved: "Visa Approved",
  pre_departure: "Visa Processing",
  alumni: "Completed",
  inactive: "Lost",
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapDbStudent(row: any): Student {
  const name = `${row.first_name || ""} ${row.last_name || ""}`.trim() || "Student"
  const totalBilled = Number(row.total_billed || 0)
  const totalPaid = Number(row.total_paid || 0)
  return {
    id: row.id,
    studentCode: `STU-${String(row.id || "").replace(/-/g, "").slice(0, 4).toUpperCase()}`,
    name,
    avatar: name
      .split(" ")
      .map((p: string) => p[0])
      .join("")
      .slice(0, 2)
      .toUpperCase(),
    email: row.email || "",
    phone: row.phone || "",
    dob: row.dob || "",
    passportNumber: row.passport_number || "",
    city: row.city || "",
    country: row.country || "India",
    highestQualification: row.grade_level || "",
    institution: row.current_institution || "",
    gpaOrPercentage: row.academic_score || "",
    englishTest: "English",
    englishScore: row.english_test_score || "",
    destination: row.target_country || "Study Abroad",
    course: row.career_goals || "Higher Education",
    intake: row.target_intake || "Upcoming",
    counsellor: row.profiles?.full_name || "Owner",
    status: DB_STATUS_TO_UI[row.status] || "Application",
    visaStatus: row.status === "visa_approved" ? "Approved" : "Not Applied",
    enrollmentStatus: row.status === "enrolled" ? "Enrolled" : "Pending",
    documentProgress: Number(row.document_progress || 0),
    totalPaid,
    balanceDue: Math.max(0, totalBilled - totalPaid),
    createdAt: row.created_at ? new Date(row.created_at).toISOString().slice(0, 10) : "",
    applicationsCount: Array.isArray(row.applications) ? row.applications.length : 0,
  }
}

export function StudentsClientView() {
  const [students, setStudents] = React.useState<Student[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState("ALL")
  const [destFilter, setDestFilter] = React.useState("ALL")
  const [counsellorFilter, setCounsellorFilter] = React.useState("ALL")

  const fetchStudents = React.useCallback(async () => {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("students")
        .select("*, profiles(full_name), applications(id)")
        .order("created_at", { ascending: false })
      if (!error && data) {
        setStudents(data.map(mapDbStudent))
      }
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchStudents()
    const supabase = createClient()
    const channel = supabase
      .channel("students-live-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "students" }, () => fetchStudents())
      .on("postgres_changes", { event: "*", schema: "public", table: "documents" }, () => fetchStudents())
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchStudents])

  const filteredStudents = React.useMemo(() => {
    return students.filter((s) => {
      const matchSearch =
        search === "" ||
        s.name.toLowerCase().includes(search.toLowerCase()) ||
        s.email.toLowerCase().includes(search.toLowerCase()) ||
        s.studentCode.toLowerCase().includes(search.toLowerCase()) ||
        s.course.toLowerCase().includes(search.toLowerCase())

      const matchStatus = statusFilter === "ALL" || s.status === statusFilter
      const matchDest = destFilter === "ALL" || s.destination === destFilter
      const matchCounsellor = counsellorFilter === "ALL" || s.counsellor === counsellorFilter

      return matchSearch && matchStatus && matchDest && matchCounsellor
    })
  }, [students, search, statusFilter, destFilter, counsellorFilter])

  // Quick CSV Export
  const handleExportCSV = () => {
    const headers = ["Student ID", "Name", "Email", "Phone", "Destination", "Course", "Intake", "Counsellor", "Status", "Visa Status", "Docs %"]
    const rows = filteredStudents.map(s => [
      s.studentCode,
      `"${s.name}"`,
      s.email,
      s.phone,
      `"${s.destination}"`,
      `"${s.course}"`,
      s.intake,
      `"${s.counsellor}"`,
      s.status,
      s.visaStatus,
      `${s.documentProgress}%`
    ])
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.join(","))].join("\n")
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `pathway_students_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast.success(`Exported ${filteredStudents.length} student records`)
  }

  // Delete student
  const handleDeleteStudent = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete student "${name}"?`)) {
      return;
    }
    const supabase = createClient()
    const { error } = await supabase.from("students").delete().eq("id", id)
    if (error) {
      toast.error("Failed to delete student: " + error.message)
      return
    }
    setStudents((prev) => prev.filter((s) => s.id !== id));
    toast.success(`Student "${name}" deleted`);
  };

  const avgDocs = Math.round(students.reduce((acc, s) => acc + s.documentProgress, 0) / (students.length || 1))

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[var(--ds-text)]">
              Student Directory
            </h1>
            <span className="px-2.5 py-0.5 rounded-[4px] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] text-xs font-bold border border-[var(--ds-accent)]">
              {students.length} Enrolled Profiles
            </span>
          </div>
          <p className="text-xs md:text-sm text-[var(--ds-text-secondary)] mt-1">
            Complete lifecycle tracking of enrolled students across admissions, documentation, visa filing, and deposits.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            className="rounded-[8px] border-[var(--ds-border)] bg-[var(--ds-surface)] hover:bg-[var(--ds-bg)] text-[var(--ds-text)] text-xs h-9 px-3.5 flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5 text-[var(--ds-accent)]" /> Export Roster
          </Button>
          <CRMQuickActions />
        </div>
      </div>

      {/* Quick Metrics Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4">
          <p className="text-[11px] text-[var(--ds-text-secondary)] font-semibold">Active Roster</p>
          <p className="text-2xl font-bold text-[var(--ds-text)] mt-1">{students.length}</p>
          <p className="text-[11px] text-[var(--ds-success)] mt-1 flex items-center gap-1">
            <CheckCircle2 className="h-3 w-3" /> 100% Verified records
          </p>
        </div>

        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4">
          <p className="text-[11px] text-[var(--ds-text-secondary)] font-semibold">In Visa Processing</p>
          <p className="text-2xl font-bold text-[var(--ds-accent)] mt-1">
            {students.filter(s => s.status === "Visa Processing" || s.visaStatus === "Lodged").length}
          </p>
          <p className="text-[11px] text-[var(--ds-text-secondary)] mt-1">Lodged at embassies</p>
        </div>

        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4">
          <p className="text-[11px] text-[var(--ds-text-secondary)] font-semibold">Visa Approved</p>
          <p className="text-2xl font-bold text-[var(--ds-success)] mt-1">
            {students.filter(s => s.status === "Visa Approved" || s.visaStatus === "Approved").length}
          </p>
          <p className="text-[11px] text-[var(--ds-text-secondary)] mt-1">Ready for departure</p>
        </div>

        <div className="rounded-[8px] border border-[var(--ds-accent)] bg-[var(--ds-accent-subtle)] p-4">
          <p className="text-[11px] text-[var(--ds-accent)] font-semibold">Avg Document Index</p>
          <p className="text-2xl font-bold text-[var(--ds-accent)] mt-1">{avgDocs}%</p>
          <p className="text-[11px] text-[var(--ds-accent)]/80 mt-1">Compliance index</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative flex-1 w-full sm:min-w-[260px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ds-text-secondary)]" />
            <input
              placeholder="Search students by name, email, student code (e.g. STU-2041)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 h-9 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)] text-xs text-[var(--ds-text)] placeholder:text-[var(--ds-text-secondary)] outline-none focus:border-[var(--ds-accent)]"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto">
            <NativeSelect
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 w-full sm:w-auto truncate rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] font-medium outline-none cursor-pointer"
            >
              <option value="ALL" className="bg-[var(--ds-bg)]">All Statuses</option>
              <option value="Prospect" className="bg-[var(--ds-bg)]">Prospect</option>
              <option value="Counselling" className="bg-[var(--ds-bg)]">Counselling</option>
              <option value="Application" className="bg-[var(--ds-bg)]">Application</option>
              <option value="Offer Received" className="bg-[var(--ds-bg)]">Offer Received</option>
              <option value="Deposit Paid" className="bg-[var(--ds-bg)]">Deposit Paid</option>
              <option value="Visa Processing" className="bg-[var(--ds-bg)]">Visa Processing</option>
              <option value="Visa Approved" className="bg-[var(--ds-bg)]">Visa Approved</option>
              <option value="Enrolled" className="bg-[var(--ds-bg)]">Enrolled</option>
            </NativeSelect>

            <NativeSelect
              value={destFilter}
              onChange={(e) => setDestFilter(e.target.value)}
              className="h-9 w-full sm:w-auto truncate rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] font-medium outline-none cursor-pointer"
            >
              <option value="ALL" className="bg-[var(--ds-bg)]">All Destinations</option>
              <option value="United Kingdom" className="bg-[var(--ds-bg)]">United Kingdom</option>
              <option value="United States" className="bg-[var(--ds-bg)]">United States</option>
              <option value="Canada" className="bg-[var(--ds-bg)]">Canada</option>
              <option value="Australia" className="bg-[var(--ds-bg)]">Australia</option>
            </NativeSelect>

            <NativeSelect
              value={counsellorFilter}
              onChange={(e) => setCounsellorFilter(e.target.value)}
              className="h-9 w-full sm:w-auto truncate rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] font-medium outline-none cursor-pointer"
            >
              <option value="ALL" className="bg-[var(--ds-bg)]">All Counsellors</option>
              <option value="Rohan Varma" className="bg-[var(--ds-bg)]">Rohan Varma</option>
              <option value="Neha Sharma" className="bg-[var(--ds-bg)]">Neha Sharma</option>
              <option value="Dev Patel" className="bg-[var(--ds-bg)]">Dev Patel</option>
            </NativeSelect>

            {(search || statusFilter !== "ALL" || destFilter !== "ALL" || counsellorFilter !== "ALL") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("")
                  setStatusFilter("ALL")
                  setDestFilter("ALL")
                  setCounsellorFilter("ALL")
                }}
                className="col-span-2 sm:col-span-1 h-9 text-xs text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] rounded-[8px] hover:bg-[var(--ds-bg)]"
              >
                Reset
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Students High-Density Data Table */}
      <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-xs md:text-sm">
            <thead>
              <tr className="border-b border-[var(--ds-border)] bg-[var(--ds-bg)] text-[var(--ds-text-secondary)] text-[11px] tracking-wider font-semibold">
                <th className="py-3.5 px-4">Student Profile</th>
                <th className="py-3.5 px-3">Destination &amp; Program</th>
                <th className="py-3.5 px-3">Counsellor</th>
                <th className="py-3.5 px-3">Stage</th>
                <th className="py-3.5 px-3">Visa Status</th>
                <th className="py-3.5 px-3">Documents %</th>
                <th className="py-3.5 px-3">Apps</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ds-border)]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[var(--ds-text-secondary)]">
                    Loading enrolled students from Supabase...
                  </td>
                </tr>
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[var(--ds-text-secondary)]">
                    No student records found matching the criteria.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s) => (
                  <tr key={s.id} className="hover:bg-[var(--ds-bg)] transition-colors group">
                    <td className="py-3.5 px-4 min-w-[200px]">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-[8px] bg-[var(--ds-accent-subtle)] border border-[var(--ds-accent)] flex items-center justify-center font-bold text-xs text-[var(--ds-accent)] shrink-0">
                          {s.avatar || s.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <Link
                            href={`/students/${s.id}`}
                            className="font-bold text-[var(--ds-text)] hover:text-[var(--ds-accent)] transition-colors block"
                          >
                            {s.name}
                          </Link>
                          <div className="text-[11px] text-[var(--ds-text-secondary)] flex items-center gap-2 mt-0.5">
                            <span className="tabular-nums text-[var(--ds-accent)]/90">{s.studentCode}</span>
                            <span>•</span>
                            <span className="tabular-nums">{s.phone}</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-3 min-w-[200px]">
                      <p className="font-medium text-[var(--ds-text)]">{s.course}</p>
                      <p className="text-[11px] text-[var(--ds-text-secondary)] mt-0.5 flex items-center gap-1">
                        <Globe className="h-3 w-3 text-[var(--ds-accent)]" />
                        <span>{s.destination}</span>
                        <span>•</span>
                        <span className="text-[var(--ds-accent)] font-semibold">{s.intake}</span>
                      </p>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span className="text-xs text-[var(--ds-text)] font-medium">{s.counsellor}</span>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <StatusBadge status={s.status} />
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-[4px] border ${
                        s.visaStatus === "Approved"
                          ? "bg-[var(--ds-success-subtle)] text-[var(--ds-success)] border-[var(--ds-border)]"
                          : s.visaStatus === "Lodged"
                          ? "bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] border-[var(--ds-border)]"
                          : "bg-[var(--ds-bg)] text-[var(--ds-text-secondary)] border-[var(--ds-border)]"
                      }`}>
                        <ShieldCheck className="h-3 w-3" /> {s.visaStatus}
                      </span>
                    </td>

                    {/* Document Progress Bar */}
                    <td className="py-3.5 px-3 min-w-[140px]">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 bg-[var(--ds-bg)] h-2 rounded-[4px] overflow-hidden border border-[var(--ds-border)]">
                          <div
                            className={`h-full rounded-[4px] transition-all duration-500 ${
                              s.documentProgress === 100
                                ? "bg-emerald-400"
                                : s.documentProgress >= 60
                                ? "bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white"
                                : "bg-amber-400"
                            }`}
                            style={{ width: `${s.documentProgress}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-semibold text-[var(--ds-text-secondary)] w-8 text-right tabular-nums">
                          {s.documentProgress}%
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-[4px] bg-[var(--ds-bg)] text-xs font-semibold text-[var(--ds-text)] border border-[var(--ds-border)]">
                        {s.applicationsCount}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        <a
                          href={`https://wa.me/${s.phone.replace(/[^0-9]/g, "")}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-[4px] text-[var(--ds-success)] hover:bg-[var(--ds-success-subtle)] transition-colors"
                          title="WhatsApp Student"
                        >
                          <MessageCircle className="h-4 w-4" />
                        </a>
                        <Button
                          variant="ghost"
                          size="sm"
                          asChild
                          className="h-8 px-2.5 text-xs text-[var(--ds-text-secondary)] rounded-[4px] hover:text-[var(--ds-accent)] hover:bg-[var(--ds-bg)]"
                        >
                          <Link href={`/students/${s.id}`}>
                            View Profile
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteStudent(s.id, s.name)}
                          className="h-8 w-8 p-0 text-[var(--ds-text-secondary)] hover:text-[var(--ds-danger)] hover:bg-[var(--ds-danger-subtle)] rounded-[4px] transition-colors"
                          title="Delete Student"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
