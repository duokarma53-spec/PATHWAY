"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import {
  Search,
  Download,
  GraduationCap,
  MessageCircle,
  Phone,
  ShieldCheck,
  Trash2,
  Plus,
  Mail,
  MapPin,
  Clock,
  Pencil,
  ExternalLink,
  Send,
  FileCheck2,
  Calendar,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { CountrySearchCombobox } from "@/components/ui/country-search-combobox"
import {
  getCachedAuthUser,
  getCachedQuery,
  invalidateCachePrefix,
  setCachedQuery,
} from "@/lib/cache/crm-cache"
import type { Student } from "@/lib/crm-types"

const DocumentsClientView = dynamic(
  () => import("../documents/documents-client").then((m) => m.DocumentsClientView),
  {
    ssr: false,
    loading: () => <PwTableSkeleton rows={6} columns={5} />,
  }
)
import {
  ListPagination,
  SortableHead,
  SortState,
  toggleSort,
} from "@/components/ui/data-table-controls"
import {
  PwButton,
  PwDrawer,
  PwEmptyState,
  PwErrorState,
  PwInput,
  PwModal,
  PwSelect,
  PwStatCard,
  PwStatCardSkeleton,
  PwStatusBadge,
  PwTableSkeleton,
  PwTabs,
  PwTextarea,
  pwToast,
} from "@/components/design-system"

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

type StudentSortKey =
  | "name"
  | "destination"
  | "counsellor"
  | "status"
  | "visaStatus"
  | "documentProgress"
  | "applicationsCount"

const PAGE_SIZE = 25

const STUDENT_LIST_COLUMNS =
  "id, first_name, last_name, email, phone, target_country, career_goals, target_intake, status, document_progress, total_billed, total_paid, assigned_counsellor, created_at, profiles(full_name), applications(id)"

const STUDENT_UI_STATUS_TO_DB: Record<string, string[]> = {
  Prospect: ["prospect"],
  Counselling: ["counselling"],
  Application: ["active"],
  "Offer Received": ["offer_received"],
  "Deposit Paid": ["deposit_paid"],
  "Visa Processing": ["pre_departure"],
  "Visa Approved": ["visa_approved"],
  Enrolled: ["enrolled"],
  Completed: ["alumni"],
  Lost: ["inactive"],
}

const STUDENT_SORT_COL: Record<StudentSortKey, string> = {
  name: "first_name",
  destination: "target_country",
  counsellor: "assigned_counsellor",
  status: "status",
  visaStatus: "status",
  documentProgress: "document_progress",
  applicationsCount: "created_at",
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function applyStudentServerFilters<T extends { eq: any; in: any; or: any }>(
  query: T,
  opts: { search: string; statusFilter: string; destFilter: string }
): T {
  let q = query
  if (opts.statusFilter !== "ALL") {
    const mapped = STUDENT_UI_STATUS_TO_DB[opts.statusFilter]
    if (mapped && mapped.length === 1) q = q.eq("status", mapped[0])
    else if (mapped && mapped.length > 1) q = q.in("status", mapped)
  }
  if (opts.destFilter !== "ALL") {
    q = q.eq("target_country", opts.destFilter)
  }
  const term = opts.search.trim().replace(/[,%()]/g, " ")
  if (term) {
    q = q.or(
      `first_name.ilike.%${term}%,last_name.ilike.%${term}%,email.ilike.%${term}%,phone.ilike.%${term}%,career_goals.ilike.%${term}%`
    )
  }
  return q
}

interface StudentNoteItem {
  id: string
  author: string
  content: string
  timestamp: string
}

interface StudentTaskItem {
  id: string
  title: string
  dueDate: string
  status: string
}

interface EditStudentForm {
  id: string
  firstName: string
  lastName: string
  email: string
  phone: string
  city: string
  targetCountry: string
  targetIntake: string
  careerGoals: string
  statusDb: string
  academicScore: string
  englishTestScore: string
  notes: string
}

export function StudentsClientView({
  initialTab,
}: {
  initialTab?: "students" | "pending-documents"
}) {
  const searchParams = useSearchParams()
  const urlTab = searchParams.get("tab")
  const resolvedInitialTab: "students" | "pending-documents" =
    initialTab || (urlTab === "pending-documents" ? "pending-documents" : "students")

  const [activeTab, setActiveTab] = React.useState<"students" | "pending-documents">(
    resolvedInitialTab
  )
  const [students, setStudents] = React.useState<Student[]>([])
  const [totalCount, setTotalCount] = React.useState(0)
  const [summaryStats, setSummaryStats] = React.useState({
    total: 0,
    visaProcessing: 0,
    visaApproved: 0,
    avgDocs: 0,
  })
  const [destinations, setDestinations] = React.useState<string[]>([])
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [search, setSearch] = React.useState("")
  const [debouncedSearch, setDebouncedSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState("ALL")
  const [destFilter, setDestFilter] = React.useState("ALL")
  const [counsellorFilter, setCounsellorFilter] = React.useState("ALL")
  const [sort, setSort] = React.useState<SortState<StudentSortKey>>({
    key: "name",
    direction: "asc",
  })
  const [page, setPage] = React.useState(1)

  // Quick Detail Drawer
  const [drawerStudent, setDrawerStudent] = React.useState<Student | null>(null)
  const [drawerLoading, setDrawerLoading] = React.useState(false)
  const [drawerNotes, setDrawerNotes] = React.useState<StudentNoteItem[]>([])
  const [drawerTasks, setDrawerTasks] = React.useState<StudentTaskItem[]>([])
  const [drawerAppsCount, setDrawerAppsCount] = React.useState(0)
  const [newNote, setNewNote] = React.useState("")
  const [savingNote, setSavingNote] = React.useState(false)
  const [followupTitle, setFollowupTitle] = React.useState("")
  const [followupDate, setFollowupDate] = React.useState("")
  const [savingFollowup, setSavingFollowup] = React.useState(false)

  // Edit Student Modal
  const [editOpen, setEditOpen] = React.useState(false)
  const [editForm, setEditForm] = React.useState<EditStudentForm | null>(null)
  const [editErrors, setEditErrors] = React.useState<Record<string, string>>({})
  const [savingEdit, setSavingEdit] = React.useState(false)

  React.useEffect(() => {
    setActiveTab(resolvedInitialTab)
  }, [resolvedInitialTab])

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(t)
  }, [search])

  const cacheKey = React.useMemo(
    () =>
      `students:page:${page}:q:${debouncedSearch}:st:${statusFilter}:dest:${destFilter}:sort:${sort.key}:${sort.direction}`,
    [page, debouncedSearch, statusFilter, destFilter, sort]
  )

  const fetchStudents = React.useCallback(
    async (force = false) => {
      setLoadError(null)
      try {
        const user = await getCachedAuthUser()

        if (!force) {
          const cached = getCachedQuery<{
            rows: Student[]
            totalCount: number
            summaryStats: { total: number; visaProcessing: number; visaApproved: number; avgDocs: number }
            destinations: string[]
          }>(cacheKey)
          if (cached) {
            setStudents(cached.data.rows)
            setTotalCount(cached.data.totalCount)
            setSummaryStats(cached.data.summaryStats)
            setDestinations(cached.data.destinations)
            setLoading(false)
            if (!cached.isStale) return
          }
        }

        if (students.length === 0) setLoading(true)
        const supabase = createClient()
        const from = (page - 1) * PAGE_SIZE
        const to = from + PAGE_SIZE - 1
        const sortColumn = STUDENT_SORT_COL[sort.key] || "created_at"

        const [listRes, statsRes] = await Promise.all([
          applyStudentServerFilters(
            supabase
              .from("students")
              .select(STUDENT_LIST_COLUMNS, { count: "exact" })
              .order(sortColumn, { ascending: sort.direction === "asc" })
              .range(from, to),
            { search: debouncedSearch, statusFilter, destFilter }
          ),
          supabase.from("students").select("status, document_progress, target_country").limit(500),
        ])

        if (listRes.error) {
          setLoadError(listRes.error.message)
          return
        }

        const mappedRows = (listRes.data || []).map(mapDbStudent)
        const nextTotal = listRes.count ?? mappedRows.length

        const allMeta = statsRes.data || []
        const metaTotal = allMeta.length || nextTotal
        const visaProcessing = allMeta.filter((s) => s.status === "pre_departure").length
        const visaApproved = allMeta.filter((s) => s.status === "visa_approved").length
        const avgDocs = allMeta.length
          ? Math.round(
              allMeta.reduce((acc, s) => acc + Number(s.document_progress || 0), 0) / allMeta.length
            )
          : 0
        const nextStats = { total: metaTotal, visaProcessing, visaApproved, avgDocs }
        const uniqueDests = Array.from(
          new Set(allMeta.map((s) => s.target_country).filter(Boolean) as string[])
        ).sort()

        setStudents(mappedRows)
        setTotalCount(nextTotal)
        setSummaryStats(nextStats)
        setDestinations(uniqueDests)

        if (user?.id) {
          setCachedQuery(
            cacheKey,
            { rows: mappedRows, totalCount: nextTotal, summaryStats: nextStats, destinations: uniqueDests },
            user.id
          )
        }
      } catch (err: unknown) {
        setLoadError(err instanceof Error ? err.message : "Failed to load students")
      } finally {
        setLoading(false)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cacheKey, page, debouncedSearch, statusFilter, destFilter, sort]
  )

  React.useEffect(() => {
    fetchStudents()
    const supabase = createClient()
    const channel = supabase
      .channel("students-live-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "students" }, () => {
        invalidateCachePrefix("students:")
        invalidateCachePrefix("today:")
        fetchStudents(true)
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "documents" }, () => {
        invalidateCachePrefix("students:")
        fetchStudents(true)
      })
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchStudents])

  React.useEffect(() => {
    setPage(1)
  }, [debouncedSearch, statusFilter, destFilter, counsellorFilter, sort])

  const openStudentDrawer = React.useCallback(async (stu: Student) => {
    setDrawerStudent(stu)
    setDrawerLoading(true)
    setNewNote("")
    setFollowupTitle("")
    setFollowupDate("")
    try {
      const supabase = createClient()
      const [notesRes, tasksRes, appsRes] = await Promise.all([
        supabase
          .from("notes")
          .select("id, content, created_at, profiles(full_name)")
          .eq("student_id", stu.id)
          .order("created_at", { ascending: false })
          .limit(20),
        supabase
          .from("tasks")
          .select("id, title, due_date, status")
          .eq("student_id", stu.id)
          .neq("status", "completed")
          .order("due_date", { ascending: true })
          .limit(10),
        supabase
          .from("applications")
          .select("id", { count: "exact", head: true })
          .eq("student_id", stu.id),
      ])

      if (notesRes.data) {
        setDrawerNotes(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          notesRes.data.map((n: any) => ({
            id: n.id,
            author: n.profiles?.full_name || "Owner",
            content: n.content,
            timestamp: n.created_at ? new Date(n.created_at).toLocaleString("en-IN") : "",
          }))
        )
      } else {
        setDrawerNotes([])
      }

      if (tasksRes.data) {
        setDrawerTasks(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          tasksRes.data.map((t: any) => ({
            id: t.id,
            title: t.title,
            dueDate: t.due_date
              ? new Date(t.due_date).toLocaleDateString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                })
              : "—",
            status: t.status || "pending",
          }))
        )
      } else {
        setDrawerTasks([])
      }

      setDrawerAppsCount(appsRes.count ?? stu.applicationsCount)
    } finally {
      setDrawerLoading(false)
    }
  }, [])

  const openEditStudent = async (stu: Student) => {
    const supabase = createClient()
    const { data } = await supabase
      .from("students")
      .select(
        "id, first_name, last_name, email, phone, city, target_country, target_intake, career_goals, status, academic_score, english_test_score, notes"
      )
      .eq("id", stu.id)
      .maybeSingle()

    const parts = stu.name.split(" ")
    setEditForm({
      id: stu.id,
      firstName: data?.first_name || parts[0] || "",
      lastName: data?.last_name || parts.slice(1).join(" ") || "",
      email: data?.email || stu.email || "",
      phone: data?.phone || stu.phone || "",
      city: data?.city || stu.city || "",
      targetCountry: data?.target_country || stu.destination || "United Kingdom",
      targetIntake: data?.target_intake || stu.intake || "",
      careerGoals: data?.career_goals || stu.course || "",
      statusDb: data?.status || "active",
      academicScore: data?.academic_score || stu.gpaOrPercentage || "",
      englishTestScore: data?.english_test_score || stu.englishScore || "",
      notes: data?.notes || "",
    })
    setEditErrors({})
    setEditOpen(true)
  }

  const handleSaveStudentEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editForm) return
    const errs: Record<string, string> = {}
    if (editForm.firstName.trim().length < 2) errs.firstName = "First name is required."
    if (editForm.lastName.trim().length < 1) errs.lastName = "Last name is required."
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editForm.email.trim())) {
      errs.email = "Valid email address is required."
    }
    setEditErrors(errs)
    if (Object.keys(errs).length > 0) return

    setSavingEdit(true)
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("students")
        .update({
          first_name: editForm.firstName.trim(),
          last_name: editForm.lastName.trim(),
          email: editForm.email.trim(),
          phone: editForm.phone.trim() || null,
          city: editForm.city.trim() || null,
          target_country: editForm.targetCountry,
          target_intake: editForm.targetIntake.trim() || null,
          career_goals: editForm.careerGoals.trim() || null,
          status: editForm.statusDb,
          academic_score: editForm.academicScore.trim() || null,
          english_test_score: editForm.englishTestScore.trim() || null,
          notes: editForm.notes.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editForm.id)

      if (error) throw error
      invalidateCachePrefix("students:")
      invalidateCachePrefix("today:")
      pwToast.success("Student profile updated")
      setEditOpen(false)
      await fetchStudents(true)
      if (drawerStudent?.id === editForm.id) {
        setDrawerStudent((prev) =>
          prev
            ? {
                ...prev,
                name: `${editForm.firstName.trim()} ${editForm.lastName.trim()}`,
                email: editForm.email.trim(),
                phone: editForm.phone.trim(),
                destination: editForm.targetCountry,
                course: editForm.careerGoals.trim() || prev.course,
                intake: editForm.targetIntake.trim() || prev.intake,
                status: DB_STATUS_TO_UI[editForm.statusDb] || prev.status,
              }
            : prev
        )
      }
    } catch (err: unknown) {
      pwToast.error("Failed to save student", err instanceof Error ? err.message : undefined)
    } finally {
      setSavingEdit(false)
    }
  }

  const handleAddDrawerNote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!drawerStudent || !newNote.trim()) return
    setSavingNote(true)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("notes")
        .insert([{ student_id: drawerStudent.id, content: newNote.trim() }])
        .select("id, content, created_at, profiles(full_name)")
        .single()
      if (error || !data) throw new Error(error?.message || "Failed to save note")

      setDrawerNotes((prev) => [
        {
          id: data.id,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          author: (data as any).profiles?.full_name || "Owner",
          content: data.content,
          timestamp: data.created_at ? new Date(data.created_at).toLocaleString("en-IN") : "Just now",
        },
        ...prev,
      ])
      setNewNote("")
      pwToast.success("Note saved")
    } catch (err: unknown) {
      pwToast.error("Failed to save note", err instanceof Error ? err.message : undefined)
    } finally {
      setSavingNote(false)
    }
  }

  const handleAddDrawerFollowup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!drawerStudent || !followupTitle.trim() || !followupDate) {
      pwToast.error("Enter a follow-up title and date")
      return
    }
    setSavingFollowup(true)
    try {
      const supabase = createClient()
      const dueIso = new Date(`${followupDate}T11:30:00+05:30`).toISOString()
      const { data, error } = await supabase
        .from("tasks")
        .insert([
          {
            title: followupTitle.trim(),
            student_id: drawerStudent.id,
            category: "follow_up",
            priority: "medium",
            due_date: dueIso,
            status: "pending",
          },
        ])
        .select("id, title, due_date, status")
        .single()
      if (error || !data) throw new Error(error?.message || "Failed to schedule follow-up")

      setDrawerTasks((prev) => [
        {
          id: data.id,
          title: data.title,
          dueDate: new Date(data.due_date).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
          status: data.status,
        },
        ...prev,
      ])
      setFollowupTitle("")
      setFollowupDate("")
      pwToast.success("Follow-up task scheduled")
    } catch (err: unknown) {
      pwToast.error("Failed to schedule follow-up", err instanceof Error ? err.message : undefined)
    } finally {
      setSavingFollowup(false)
    }
  }

  const counsellors = React.useMemo(
    () => Array.from(new Set(students.map((s) => s.counsellor).filter(Boolean))).sort(),
    [students]
  )

  const hasActiveFilters =
    search !== "" || statusFilter !== "ALL" || destFilter !== "ALL" || counsellorFilter !== "ALL"

  const clearFilters = () => {
    setSearch("")
    setDebouncedSearch("")
    setStatusFilter("ALL")
    setDestFilter("ALL")
    setCounsellorFilter("ALL")
  }

  const filteredStudents = React.useMemo(() => {
    if (counsellorFilter === "ALL") return students
    return students.filter((s) => s.counsellor === counsellorFilter)
  }, [students, counsellorFilter])

  const pagedStudents = filteredStudents

  const handleExportCSV = async () => {
    const supabase = createClient()
    const sortColumn = STUDENT_SORT_COL[sort.key] || "created_at"
    const { data, error } = await applyStudentServerFilters(
      supabase
        .from("students")
        .select(STUDENT_LIST_COLUMNS)
        .order(sortColumn, { ascending: sort.direction === "asc" })
        .limit(1000),
      { search: debouncedSearch, statusFilter, destFilter }
    )
    if (error) {
      pwToast.error("Could not export students", error.message)
      return
    }
    const exportList = (data || []).map(mapDbStudent)
    const headers = [
      "Student ID",
      "Name",
      "Email",
      "Phone",
      "Destination",
      "Course",
      "Intake",
      "Counsellor",
      "Status",
      "Visa Status",
      "Docs %",
    ]
    const rows = exportList.map((s) => [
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
      `${s.documentProgress}%`,
    ])
    const csvContent =
      "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const link = document.createElement("a")
    link.setAttribute("href", encodeURI(csvContent))
    link.setAttribute("download", `pathway_students_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    pwToast.success(`Exported ${exportList.length} student records`)
  }

  const handleDeleteStudent = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete student "${name}"?`)) return
    const supabase = createClient()
    const { error } = await supabase.from("students").delete().eq("id", id)
    if (error) {
      pwToast.error("Failed to delete student", error.message)
      return
    }
    invalidateCachePrefix("students:")
    invalidateCachePrefix("today:")
    setStudents((prev) => prev.filter((s) => s.id !== id))
    if (drawerStudent?.id === id) setDrawerStudent(null)
    pwToast.success(`Student "${name}" deleted`)
    fetchStudents(true)
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-14 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)] leading-tight">
            Students
          </h1>
          <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-1">
            Enrolled student profiles across admissions, local vault documents and visa stages.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <PwButton type="button" variant="secondary" size="sm" onClick={handleExportCSV}>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export CSV</span>
          </PwButton>
          <PwButton asChild variant="primary" size="md">
            <Link href="/students/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Student</span>
            </Link>
          </PwButton>
        </div>
      </div>

      {/* Tabs */}
      <PwTabs
        ariaLabel="Students directory views"
        value={activeTab}
        onValueChange={setActiveTab}
        items={[
          { value: "students", label: "All Students", count: summaryStats.total },
          { value: "pending-documents", label: "Pending Documents" },
        ]}
      />

      {activeTab === "pending-documents" ? (
        <DocumentsClientView embedded defaultStatus="PENDING_DOCS" />
      ) : (
        <>
          {loadError && (
            <PwErrorState
              title="Could not load students"
              message={loadError}
              onRetry={() => fetchStudents(true)}
            />
          )}

          {/* Metrics Row */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <PwStatCardSkeleton />
              <PwStatCardSkeleton />
              <PwStatCardSkeleton />
              <PwStatCardSkeleton />
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <PwStatCard
                variant="orange"
                title="Enrolled Students"
                value={summaryStats.total}
                subtitle="Active student profiles"
                icon={GraduationCap}
              />
              <PwStatCard
                title="Visa Processing"
                value={summaryStats.visaProcessing}
                subtitle="In visa workflow"
                icon={ShieldCheck}
              />
              <PwStatCard
                title="Visa Approved"
                value={summaryStats.visaApproved}
                subtitle="Ready for departure"
                icon={ShieldCheck}
              />
              <PwStatCard
                title="Avg Document Progress"
                value={`${summaryStats.avgDocs}%`}
                subtitle="Verified checklist ratio"
                icon={FileCheck2}
              />
            </div>
          )}

          {/* Filters */}
          <div className="glass-panel p-4">
            <div className="relative z-[3] flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
              <div className="flex-1 min-w-0">
                <PwInput
                  placeholder="Search students by name, email, course or code..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  leftIcon={<Search className="h-4 w-4" />}
                />
              </div>

              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                <div className="sm:w-40">
                  <PwSelect
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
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
                  </PwSelect>
                </div>

                <div className="sm:w-40">
                  <PwSelect
                    aria-label="Filter by destination"
                    value={destFilter}
                    onChange={(e) => setDestFilter(e.target.value)}
                  >
                    <option value="ALL">All Destinations</option>
                    {destinations.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </PwSelect>
                </div>

                <div className="sm:w-40">
                  <PwSelect
                    aria-label="Filter by counsellor"
                    value={counsellorFilter}
                    onChange={(e) => setCounsellorFilter(e.target.value)}
                  >
                    <option value="ALL">All Counsellors</option>
                    {counsellors.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </PwSelect>
                </div>

                {hasActiveFilters && (
                  <PwButton type="button" variant="ghost" size="sm" onClick={clearFilters}>
                    Clear filters
                  </PwButton>
                )}
              </div>
            </div>
          </div>

          {/* Students Table */}
          <div className="gymos-table overflow-hidden">
            <div className="relative z-[3]">
            {loading ? (
              <PwTableSkeleton rows={6} columns={7} />
            ) : pagedStudents.length === 0 && !hasActiveFilters ? (
              <div className="p-6">
                <PwEmptyState
                  icon={GraduationCap}
                  title="No students enrolled yet"
                  description="Convert a qualified lead or add a student profile directly."
                  actionLabel="Add Student"
                  onAction={() => {
                    window.location.href = "/students/new"
                  }}
                  className="border-0 shadow-none"
                />
              </div>
            ) : filteredStudents.length === 0 ? (
              <div className="p-6">
                <PwEmptyState
                  icon={Search}
                  title="No students match your filters"
                  description="Try clearing the search query or selected filters."
                  actionLabel="Clear filters"
                  onAction={clearFilters}
                  className="border-0 shadow-none"
                />
              </div>
            ) : (
              <>
                {/* Mobile Card List (< 768px) */}
                <div className="md:hidden divide-y divide-[#8F8270]/15">
                  {pagedStudents.map((s) => {
                    const cleanPhone = (s.phone || "").replace(/[^0-9]/g, "")
                    return (
                      <div
                        key={s.id}
                        onClick={() => openStudentDrawer(s)}
                        className="p-3.5 space-y-2.5 active:bg-white/40 transition-colors cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="h-9 w-9 rounded-full bg-[#E99445] border border-white/50 text-white flex items-center justify-center font-bold text-[12px] shrink-0 shadow-sm mt-0.5">
                              {s.avatar || s.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <Link
                                href={`/students/${s.id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="text-[14.5px] font-semibold text-[var(--pw-ink)] hover:text-[var(--pw-orange)] break-words leading-snug block"
                              >
                                {s.name}
                              </Link>
                              <p className="text-[12px] text-[var(--pw-ink-secondary)] mt-0.5 break-words">
                                {s.course} · {s.destination}
                              </p>
                              <p className="text-[11.5px] text-[var(--pw-ink-muted)] mt-0.5 tabular-nums">
                                {s.studentCode} · {s.applicationsCount} apps · {s.intake}
                              </p>
                            </div>
                          </div>
                          <PwStatusBadge status={s.status} />
                        </div>

                        <div className="flex items-center gap-2 pl-11">
                          <div className="flex-1 bg-[#8F8270]/20 h-1.5 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                s.documentProgress === 100
                                  ? "bg-[#59AD58]"
                                  : s.documentProgress >= 60
                                  ? "bg-[#E99445]"
                                  : "bg-[#D8A65E]"
                              }`}
                              style={{ width: `${s.documentProgress}%` }}
                            />
                          </div>
                          <span className="text-[11.5px] font-semibold text-[var(--pw-ink-secondary)] tabular-nums shrink-0">
                            {s.documentProgress}% docs
                          </span>
                        </div>

                        <div
                          className="flex flex-wrap items-center justify-between gap-2 pl-11 pt-0.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center gap-1.5">
                            {cleanPhone && (
                              <>
                                <a
                                  href={`tel:${s.phone}`}
                                  className="h-9 px-3 rounded-full border border-[var(--pw-border)] bg-[var(--pw-surface)] text-[var(--pw-ink)] inline-flex items-center gap-1.5 text-[12px] font-medium"
                                  aria-label={`Call ${s.name}`}
                                >
                                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Call</span>
                                </a>
                                <a
                                  href={`https://wa.me/${cleanPhone}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="h-9 px-3 rounded-full border border-[var(--pw-border)] bg-[var(--pw-success-soft)] text-[var(--pw-success)] inline-flex items-center gap-1.5 text-[12px] font-medium"
                                  aria-label={`WhatsApp ${s.name}`}
                                >
                                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Chat</span>
                                </a>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <Link
                              href={`/students/${s.id}`}
                              className="h-9 px-3.5 rounded-full bg-[#E99445] text-white inline-flex items-center text-[12px] font-semibold shadow-sm"
                            >
                              Profile &amp; Docs
                            </Link>
                            <button
                              type="button"
                              onClick={() => handleDeleteStudent(s.id, s.name)}
                              className="h-9 w-9 rounded-full text-[var(--pw-ink-secondary)] hover:text-[var(--pw-danger)] hover:bg-[var(--pw-danger-soft)] inline-flex items-center justify-center cursor-pointer"
                              aria-label={`Delete ${s.name}`}
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>

                <div className="hidden md:block overflow-x-auto custom-scrollbar">
                  <table className="w-full text-left border-collapse text-[14px] tabular-nums">
                    <thead>
                      <tr className="border-b border-[#8F8270]/20 text-[#77736C]">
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
                        <th className="py-3 px-4 text-right text-[12px] font-semibold text-[var(--pw-ink-secondary)]">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#8F8270]/15">
                      {pagedStudents.map((s) => {
                        const cleanPhone = (s.phone || "").replace(/[^0-9]/g, "")
                        return (
                          <tr
                            key={s.id}
                            onClick={() => openStudentDrawer(s)}
                            className="cursor-pointer hover:bg-white/45 transition-colors"
                          >
                            <td className="py-3.5 px-4 min-w-[200px]">
                              <div className="flex items-center gap-3">
                                <div className="h-9 w-9 rounded-full bg-[#E99445] border border-white/50 text-white flex items-center justify-center font-bold text-[12px] shrink-0 shadow-sm">
                                  {s.avatar || s.name.slice(0, 2).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <Link
                                    href={`/students/${s.id}`}
                                    onClick={(e) => e.stopPropagation()}
                                    className="font-semibold text-[var(--pw-ink)] hover:text-[var(--pw-orange)] transition-colors block truncate"
                                  >
                                    {s.name}
                                  </Link>
                                  <div className="text-[12px] text-[var(--pw-ink-secondary)] flex items-center gap-1.5 mt-0.5">
                                    <span>{s.studentCode}</span>
                                    <span>·</span>
                                    <span>{s.phone || s.email || "—"}</span>
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-3.5 px-3 min-w-[190px]">
                              <p className="font-medium text-[var(--pw-ink)]">{s.course}</p>
                              <p className="text-[12px] text-[var(--pw-ink-secondary)] mt-0.5">
                                {s.destination} · {s.intake}
                              </p>
                            </td>

                            <td className="py-3.5 px-3 whitespace-nowrap text-[13px] font-medium text-[var(--pw-ink)]">
                              {s.counsellor}
                            </td>

                            <td className="py-3.5 px-3 whitespace-nowrap">
                              <PwStatusBadge status={s.status} />
                            </td>

                            <td className="py-3.5 px-3 min-w-[130px]">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 bg-[#8F8270]/18 h-2 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      s.documentProgress === 100
                                        ? "bg-[#59AD58]"
                                        : s.documentProgress >= 60
                                        ? "bg-[#E99445]"
                                        : "bg-[#D8A65E]"
                                    }`}
                                    style={{ width: `${s.documentProgress}%` }}
                                  />
                                </div>
                                <span className="text-[12px] font-semibold text-[var(--pw-ink-secondary)] w-9 text-right tabular-nums">
                                  {s.documentProgress}%
                                </span>
                              </div>
                            </td>

                            <td className="py-3.5 px-3 whitespace-nowrap">
                              <span className="px-2.5 py-0.5 rounded-[9999px] bg-[var(--pw-surface-subtle)] border border-[var(--pw-border)] text-[12px] font-semibold text-[var(--pw-ink)]">
                                {s.applicationsCount}
                              </span>
                            </td>

                            <td
                              className="py-3.5 px-4 text-right whitespace-nowrap"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <div className="flex items-center justify-end gap-1.5">
                                {cleanPhone && (
                                  <>
                                    <a
                                      href={`tel:${s.phone}`}
                                      className="h-8 w-8 rounded-[9999px] border border-[var(--pw-border)] bg-[var(--pw-surface)] hover:bg-[var(--pw-surface-subtle)] text-[var(--pw-ink)] inline-flex items-center justify-center transition-colors"
                                      title="Call Student"
                                      aria-label={`Call ${s.name}`}
                                    >
                                      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                                    </a>
                                    <a
                                      href={`https://wa.me/${cleanPhone}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="h-8 w-8 rounded-[9999px] border border-[var(--pw-border)] bg-[var(--pw-success-soft)] hover:opacity-90 text-[var(--pw-success)] inline-flex items-center justify-center transition-opacity"
                                      title="WhatsApp Student"
                                      aria-label={`WhatsApp ${s.name}`}
                                    >
                                      <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                    </a>
                                  </>
                                )}
                                <PwButton
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => openStudentDrawer(s)}
                                >
                                  Quick view
                                </PwButton>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteStudent(s.id, s.name)}
                                  className="h-8 w-8 rounded-[9999px] text-[var(--pw-ink-secondary)] hover:text-[var(--pw-danger)] hover:bg-[var(--pw-danger-soft)] inline-flex items-center justify-center transition-colors cursor-pointer"
                                  title="Delete Student"
                                  aria-label={`Delete ${s.name}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                <ListPagination
                  page={page}
                  pageSize={PAGE_SIZE}
                  totalItems={totalCount}
                  onPageChange={setPage}
                />
              </>
            )}
            </div>
          </div>
        </>
      )}

      {/* Quick Detail Drawer */}
      <PwDrawer
        open={Boolean(drawerStudent)}
        onOpenChange={(open) => {
          if (!open) setDrawerStudent(null)
        }}
        title={drawerStudent?.name || "Student Details"}
        description={
          drawerStudent
            ? `${drawerStudent.studentCode} · ${drawerStudent.destination} · ${drawerStudent.course}`
            : undefined
        }
        width="lg"
        footer={
          drawerStudent && (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <PwButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => openEditStudent(drawerStudent)}
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit Student</span>
              </PwButton>
              <PwButton asChild variant="dark" size="sm">
                <Link href={`/students/${drawerStudent.id}`}>
                  <span>Full Profile &amp; Local Vault</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </PwButton>
            </div>
          )
        }
      >
        {drawerStudent && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              {drawerStudent.phone && (
                <>
                  <PwButton asChild variant="dark" size="sm">
                    <a href={`tel:${drawerStudent.phone}`}>
                      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Call {drawerStudent.phone}</span>
                    </a>
                  </PwButton>
                  <PwButton asChild variant="secondary" size="sm">
                    <a
                      href={`https://wa.me/${drawerStudent.phone.replace(/[^0-9]/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle
                        className="h-3.5 w-3.5 text-[var(--pw-success)]"
                        aria-hidden="true"
                      />
                      <span>WhatsApp</span>
                    </a>
                  </PwButton>
                </>
              )}
              {drawerStudent.email && (
                <PwButton asChild variant="secondary" size="sm">
                  <a href={`mailto:${drawerStudent.email}`}>
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Email</span>
                  </a>
                </PwButton>
              )}
            </div>

            <div className="pw-liquid-well p-4 grid grid-cols-2 gap-3.5 text-[13px]">
              <div>
                <p className="text-[11px] font-medium text-[var(--pw-ink-secondary)]">Email</p>
                <p className="font-medium text-[var(--pw-ink)] truncate mt-0.5">
                  {drawerStudent.email || "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[var(--pw-ink-secondary)]">City</p>
                <p className="font-medium text-[var(--pw-ink)] mt-0.5 inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[var(--pw-ink-muted)]" aria-hidden="true" />
                  {drawerStudent.city || drawerStudent.country}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[var(--pw-ink-secondary)]">
                  Applications / Docs
                </p>
                <p className="font-semibold text-[var(--pw-ink)] mt-0.5 tabular-nums">
                  {drawerAppsCount} app(s) · {drawerStudent.documentProgress}% docs
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[var(--pw-ink-secondary)]">Status</p>
                <div className="mt-1">
                  <PwStatusBadge status={drawerStudent.status} />
                </div>
              </div>
            </div>

            {/* Next Follow-up Tasks */}
            <div className="pw-liquid-well p-4 space-y-3">
              <h3 className="text-[14px] font-semibold text-[var(--pw-ink)] flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-[var(--pw-orange)]" aria-hidden="true" />
                Next Follow-ups ({drawerTasks.length})
              </h3>
              <form onSubmit={handleAddDrawerFollowup} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="sm:col-span-2">
                  <PwInput
                    placeholder="Follow-up task title..."
                    value={followupTitle}
                    onChange={(e) => setFollowupTitle(e.target.value)}
                  />
                </div>
                <PwInput
                  type="date"
                  value={followupDate}
                  onChange={(e) => setFollowupDate(e.target.value)}
                />
                <div className="sm:col-span-3 flex justify-end">
                  <PwButton type="submit" variant="dark" size="sm" loading={savingFollowup}>
                    Schedule Follow-up
                  </PwButton>
                </div>
              </form>
              {drawerLoading ? (
                <p className="text-[12px] text-[var(--pw-ink-secondary)]">Loading tasks...</p>
              ) : drawerTasks.length === 0 ? (
                <p className="text-[12px] text-[var(--pw-ink-secondary)] italic">
                  No open follow-ups for this student.
                </p>
              ) : (
                <ul className="space-y-2 max-h-40 overflow-y-auto custom-scrollbar">
                  {drawerTasks.map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between gap-2 rounded-[12px] border border-[var(--pw-border)] bg-[var(--pw-surface-subtle)] px-3 py-2 text-[12px]"
                    >
                      <span className="font-medium text-[var(--pw-ink)] break-words [overflow-wrap:anywhere] min-w-0">{t.title}</span>
                      <span className="text-[var(--pw-ink-secondary)] tabular-nums shrink-0 flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {t.dueDate}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Notes */}
            <div className="pw-liquid-well p-4 space-y-3">
              <h3 className="text-[14px] font-semibold text-[var(--pw-ink)]">
                Notes ({drawerNotes.length})
              </h3>
              <form onSubmit={handleAddDrawerNote} className="space-y-2">
                <PwTextarea
                  rows={2}
                  placeholder="Write a student progress note..."
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                />
                <div className="flex justify-end">
                  <PwButton type="submit" variant="primary" size="sm" loading={savingNote}>
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add Note</span>
                  </PwButton>
                </div>
              </form>
              {drawerLoading ? (
                <p className="text-[12px] text-[var(--pw-ink-secondary)]">Loading notes...</p>
              ) : drawerNotes.length === 0 ? (
                <p className="text-[12px] text-[var(--pw-ink-secondary)] italic">
                  No notes recorded yet.
                </p>
              ) : (
                <ul className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar">
                  {drawerNotes.map((n) => (
                    <li
                      key={n.id}
                      className="rounded-[12px] bg-[var(--pw-surface-subtle)] border border-[var(--pw-border)] p-3 text-[12px]"
                    >
                      <div className="flex items-center justify-between text-[var(--pw-ink-secondary)] mb-1">
                        <strong className="text-[var(--pw-ink)]">{n.author}</strong>
                        <span className="tabular-nums">{n.timestamp}</span>
                      </div>
                      <p className="text-[var(--pw-ink)] whitespace-pre-wrap">{n.content}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </PwDrawer>

      {/* Edit Student Modal */}
      <PwModal
        open={editOpen}
        onOpenChange={setEditOpen}
        title="Edit Student Profile"
        size="lg"
        footer={
          <>
            <PwButton
              type="button"
              variant="secondary"
              onClick={() => setEditOpen(false)}
              disabled={savingEdit}
            >
              Cancel
            </PwButton>
            <PwButton type="submit" form="student-edit-form" variant="primary" loading={savingEdit}>
              Save Changes
            </PwButton>
          </>
        }
      >
        {editForm && (
          <form
            id="student-edit-form"
            noValidate
            onSubmit={handleSaveStudentEdit}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <PwInput
                label="First name *"
                value={editForm.firstName}
                error={editErrors.firstName}
                onChange={(e) => {
                  setEditForm((p) => (p ? { ...p, firstName: e.target.value } : p))
                  if (editErrors.firstName) setEditErrors((er) => ({ ...er, firstName: "" }))
                }}
              />
              <PwInput
                label="Last name *"
                value={editForm.lastName}
                error={editErrors.lastName}
                onChange={(e) => {
                  setEditForm((p) => (p ? { ...p, lastName: e.target.value } : p))
                  if (editErrors.lastName) setEditErrors((er) => ({ ...er, lastName: "" }))
                }}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <PwInput
                label="Email *"
                type="email"
                value={editForm.email}
                error={editErrors.email}
                onChange={(e) => {
                  setEditForm((p) => (p ? { ...p, email: e.target.value } : p))
                  if (editErrors.email) setEditErrors((er) => ({ ...er, email: "" }))
                }}
              />
              <PwInput
                label="Phone"
                type="tel"
                value={editForm.phone}
                onChange={(e) => setEditForm((p) => (p ? { ...p, phone: e.target.value } : p))}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <CountrySearchCombobox
                id="student-target-country"
                label="Target country"
                value={editForm.targetCountry}
                onChange={(val) =>
                  setEditForm((p) => (p ? { ...p, targetCountry: val } : p))
                }
                placeholder="Search any country..."
              />
              <PwInput
                label="Course goals"
                value={editForm.careerGoals}
                onChange={(e) =>
                  setEditForm((p) => (p ? { ...p, careerGoals: e.target.value } : p))
                }
              />
              <PwSelect
                label="Lifecycle status"
                value={editForm.statusDb}
                onChange={(e) => setEditForm((p) => (p ? { ...p, statusDb: e.target.value } : p))}
              >
                <option value="active">Active</option>
                <option value="enrolled">Enrolled</option>
                <option value="visa_approved">Visa Approved</option>
                <option value="pre_departure">Pre-departure</option>
                <option value="alumni">Alumni</option>
                <option value="inactive">Inactive</option>
              </PwSelect>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <PwInput
                label="Target intake"
                value={editForm.targetIntake}
                onChange={(e) =>
                  setEditForm((p) => (p ? { ...p, targetIntake: e.target.value } : p))
                }
              />
              <PwInput
                label="Academic score"
                value={editForm.academicScore}
                onChange={(e) =>
                  setEditForm((p) => (p ? { ...p, academicScore: e.target.value } : p))
                }
              />
              <PwInput
                label="English test score"
                value={editForm.englishTestScore}
                onChange={(e) =>
                  setEditForm((p) => (p ? { ...p, englishTestScore: e.target.value } : p))
                }
              />
            </div>
            <PwTextarea
              label="Notes"
              rows={3}
              value={editForm.notes}
              onChange={(e) => setEditForm((p) => (p ? { ...p, notes: e.target.value } : p))}
            />
          </form>
        )}
      </PwModal>
    </div>
  )
}
