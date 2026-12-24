"use client"

import * as React from "react"
import { NativeSelect } from "@/components/ui/select"
import {
  Search,
  Download,
  GraduationCap,
  MessageCircle,
  ShieldCheck,
  CheckCircle2,
  Trash2,
  Globe,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { EmptyState } from "@/components/ui/empty-state"
import {
  ClearFiltersButton,
  ListPagination,
  SortableHead,
  SortState,
  toggleSort,
} from "@/components/ui/data-table-controls"
import { DocumentsClientView } from "../documents/documents-client"
import { StatusBadge } from "@/components/ui/status-badge"
import type { Student } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import Link from "next/link"
import { toast } from "sonner"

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

type StudentSortKey = "name" | "destination" | "counsellor" | "status" | "visaStatus" | "documentProgress" | "applicationsCount"
const PAGE_SIZE = 15

export function StudentsClientView({
  initialTab = "students",
}: {
  initialTab?: "students" | "pending-documents"
}) {
  const [activeTab, setActiveTab] = React.useState<"students" | "pending-documents">(initialTab)
  const [students, setStudents] = React.useState<Student[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState("ALL")
  const [destFilter, setDestFilter] = React.useState("ALL")
  const [counsellorFilter, setCounsellorFilter] = React.useState("ALL")
  const [sort, setSort] = React.useState<SortState<StudentSortKey>>({
    key: "name",
    direction: "asc",
  })
  const [page, setPage] = React.useState(1)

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

  React.useEffect(() => {
    setPage(1)
  }, [search, statusFilter, destFilter, counsellorFilter, sort])

  const destinations = React.useMemo(
    () => Array.from(new Set(students.map((s) => s.destination).filter(Boolean))).sort(),
    [students]
  )
  const counsellors = React.useMemo(
    () => Array.from(new Set(students.map((s) => s.counsellor).filter(Boolean))).sort(),
    [students]
  )

  const hasActiveFilters =
    search !== "" || statusFilter !== "ALL" || destFilter !== "ALL" || counsellorFilter !== "ALL"

  const clearFilters = () => {
    setSearch("")
    setStatusFilter("ALL")
    setDestFilter("ALL")
    setCounsellorFilter("ALL")
  }

  const filteredStudents = React.useMemo(() => {
    const q = search.toLowerCase().trim()
    const list = students.filter((s) => {
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.course.toLowerCase().includes(q)

      const matchStatus = statusFilter === "ALL" || s.status === statusFilter
      const matchDest = destFilter === "ALL" || s.destination === destFilter
      const matchCounsellor = counsellorFilter === "ALL" || s.counsellor === counsellorFilter

      return matchSearch && matchStatus && matchDest && matchCounsellor
    })

    const mult = sort.direction === "asc" ? 1 : -1
    return [...list].sort((a, b) => {
      switch (sort.key) {
        case "name":
          return a.name.localeCompare(b.name) * mult
        case "destination":
          return a.destination.localeCompare(b.destination) * mult
        case "counsellor":
          return a.counsellor.localeCompare(b.counsellor) * mult
        case "status":
          return a.status.localeCompare(b.status) * mult
        case "visaStatus":
          return a.visaStatus.localeCompare(b.visaStatus) * mult
        case "documentProgress":
          return (a.documentProgress - b.documentProgress) * mult
        case "applicationsCount":
          return (a.applicationsCount - b.applicationsCount) * mult
        default:
          return 0
      }
    })
  }, [students, search, statusFilter, destFilter, counsellorFilter, sort])

  const pagedStudents = React.useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filteredStudents.slice(start, start + PAGE_SIZE)
  }, [filteredStudents, page])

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
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleExportCSV}
          >
            <Download className="h-4 w-4 mr-1.5" /> Export CSV
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "students" | "pending-documents")}>
        <TabsList>
          <TabsTrigger value="students">All Students ({students.length})</TabsTrigger>
          <TabsTrigger value="pending-documents">Pending Documents</TabsTrigger>
        </TabsList>
      </Tabs>

      {activeTab === "pending-documents" ? (
        <DocumentsClientView embedded defaultStatus="PENDING_DOCS" />
      ) : (
        <>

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
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ds-text-secondary)]" />
            <Input
              placeholder="Search students by name, email, course or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <NativeSelect
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 sm:w-auto"
            >
              <option value="ALL">All Statuses</option>
              <option value="Prospect">Prospect</option>
              <option value="Counselling">Counselling</option>
              <option value="Application">Application</option>
              <option value="Offer Received">Offer Received</option>
              <option value="Deposit Paid">Deposit Paid</option>
              <option value="Visa Processing">Visa Processing</option>
              <option value="Visa Approved">Visa Approved</option>
              <option value="Enrolled">Enrolled</option>
            </NativeSelect>

            <NativeSelect
              aria-label="Filter by destination"
              value={destFilter}
              onChange={(e) => setDestFilter(e.target.value)}
              className="h-9 sm:w-auto"
            >
              <option value="ALL">All Destinations</option>
              {destinations.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </NativeSelect>

            <NativeSelect
              aria-label="Filter by counsellor"
              value={counsellorFilter}
              onChange={(e) => setCounsellorFilter(e.target.value)}
              className="h-9 sm:w-auto"
            >
              <option value="ALL">All Counsellors</option>
              {counsellors.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </NativeSelect>

            <ClearFiltersButton visible={hasActiveFilters} onClear={clearFilters} />
          </div>
        </div>
      </div>

      {/* Students Table */}
      <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-[14px] tabular-nums">
            <thead>
              <tr className="border-b border-[var(--ds-border)] bg-[var(--ds-bg)]">
                <SortableHead
                  label="Student Profile"
                  active={sort.key === "name"}
                  direction={sort.direction}
                  onSort={() => setSort((s) => toggleSort(s, "name"))}
                  className="pl-4"
                />
                <SortableHead
                  label="Destination & Program"
                  active={sort.key === "destination"}
                  direction={sort.direction}
                  onSort={() => setSort((s) => toggleSort(s, "destination"))}
                />
                <SortableHead
                  label="Counsellor"
                  active={sort.key === "counsellor"}
                  direction={sort.direction}
                  onSort={() => setSort((s) => toggleSort(s, "counsellor"))}
                />
                <SortableHead
                  label="Stage"
                  active={sort.key === "status"}
                  direction={sort.direction}
                  onSort={() => setSort((s) => toggleSort(s, "status"))}
                />
                <SortableHead
                  label="Visa Status"
                  active={sort.key === "visaStatus"}
                  direction={sort.direction}
                  onSort={() => setSort((s) => toggleSort(s, "visaStatus"))}
                />
                <SortableHead
                  label="Documents %"
                  active={sort.key === "documentProgress"}
                  direction={sort.direction}
                  onSort={() => setSort((s) => toggleSort(s, "documentProgress"))}
                />
                <SortableHead
                  label="Apps"
                  active={sort.key === "applicationsCount"}
                  direction={sort.direction}
                  onSort={() => setSort((s) => toggleSort(s, "applicationsCount"))}
                />
                <th className="py-3 px-4 text-right text-[12px] font-semibold text-[var(--ds-text-secondary)]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ds-border)]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[var(--ds-text-secondary)]">
                    Loading enrolled students...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-6">
                    <EmptyState
                      icon={GraduationCap}
                      title="No students enrolled yet"
                      description="Convert a qualified lead to a student to start tracking admissions and documents."
                      className="border-0"
                    />
                  </td>
                </tr>
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-6">
                    <EmptyState
                      icon={Search}
                      title="No students match your filters"
                      description="Try clearing the search query or selected filters."
                      actionLabel="Clear filters"
                      onAction={clearFilters}
                      className="border-0"
                    />
                  </td>
                </tr>
              ) : (
                pagedStudents.map((s) => (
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

        <ListPagination
          page={page}
          pageSize={PAGE_SIZE}
          totalItems={filteredStudents.length}
          onPageChange={setPage}
        />
      </div>
        </>
      )}
    </div>
  )
}
