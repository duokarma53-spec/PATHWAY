"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Mail,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Search,
  Send,
  Trash2,
} from "lucide-react"
import type { Application } from "@/lib/crm-types"
import type { ApplicationStatus } from "@/components/ui/status-badge"
import {
  ListPagination,
  SortableHead,
  SortState,
  toggleSort,
} from "@/components/ui/data-table-controls"
import { createClient } from "@/lib/supabase/client"
import {
  getCachedAuthUser,
  getCachedQuery,
  invalidateCachePrefix,
  setCachedQuery,
} from "@/lib/cache/crm-cache"
import {
  PwButton,
  PwDrawer,
  PwEmptyState,
  PwErrorState,
  PwInput,
  PwModal,
  PwSelect,
  PwStatusBadge,
  PwTableSkeleton,
  PwTabs,
  PwTextarea,
  pwToast,
} from "@/components/design-system"
import { UniversitySearchCombobox } from "@/components/applications/university-search-combobox"

const DB_STAGE_TO_UI: Record<string, ApplicationStatus> = {
  university_shortlisted: "Shortlisted",
  documents_pending: "Documents Pending",
  ready_to_apply: "Ready to Apply",
  application_submitted: "Application Submitted",
  under_university_review: "Under Review",
  conditional_offer_received: "Conditional Offer",
  unconditional_offer_received: "Unconditional Offer",
  deposit_pending: "Deposit Pending",
  fee_deposit_paid: "Deposit Paid",
  cas_i20_issued: "Visa Processing",
  visa_applied: "Visa Processing",
  visa_approved_enrolled: "Completed",
  rejected: "Rejected",
  withdrawn: "Rejected",
}

const UI_STAGE_TO_DB: Record<ApplicationStatus, string> = {
  Shortlisted: "university_shortlisted",
  "Documents Pending": "documents_pending",
  "Ready to Apply": "ready_to_apply",
  "Application Submitted": "application_submitted",
  "Under Review": "under_university_review",
  "Conditional Offer": "conditional_offer_received",
  "Unconditional Offer": "unconditional_offer_received",
  "Deposit Pending": "deposit_pending",
  "Deposit Paid": "fee_deposit_paid",
  "Visa Processing": "visa_applied",
  Completed: "visa_approved_enrolled",
  Rejected: "rejected",
}

const PROGRESSIVE_STAGES: ApplicationStatus[] = [
  "Shortlisted",
  "Documents Pending",
  "Ready to Apply",
  "Application Submitted",
  "Under Review",
  "Conditional Offer",
  "Unconditional Offer",
  "Deposit Pending",
  "Deposit Paid",
  "Visa Processing",
  "Completed",
]

const ALL_STAGES: ApplicationStatus[] = [...PROGRESSIVE_STAGES, "Rejected"]

const STAGE_NEXT_ACTION: Record<ApplicationStatus, string> = {
  Shortlisted: "Collect required documents",
  "Documents Pending": "Follow up on missing documents",
  "Ready to Apply": "Submit online application",
  "Application Submitted": "Confirm university receipt",
  "Under Review": "Track admission decision",
  "Conditional Offer": "Clear offer conditions",
  "Unconditional Offer": "Confirm fee deposit",
  "Deposit Pending": "Collect tuition deposit",
  "Deposit Paid": "Request CAS / I-20 & apply visa",
  "Visa Processing": "Track embassy decision",
  Completed: "Enrolment complete",
  Rejected: "Review alternate universities",
}

const BOARD_GROUPS: {
  id: string
  title: string
  stages: ApplicationStatus[]
}[] = [
  {
    id: "preparation",
    title: "Preparation",
    stages: ["Shortlisted", "Documents Pending", "Ready to Apply"],
  },
  {
    id: "review",
    title: "Review and submission",
    stages: ["Application Submitted", "Under Review"],
  },
  {
    id: "offer",
    title: "Offer",
    stages: ["Conditional Offer", "Unconditional Offer", "Rejected"],
  },
  {
    id: "deposit-visa",
    title: "Deposit and visa",
    stages: ["Deposit Pending", "Deposit Paid", "Visa Processing", "Completed"],
  },
]

interface ApplicationRow extends Application {
  universityId: string
  studentPhone: string
  studentEmail: string
  rawOfferStatus: string
  rawDepositStatus: string
  rawVisaStatus: string
  rawDeadline: string
  notes: string
}

interface LookupStudent {
  id: string
  name: string
  phone: string
}

interface LookupUniversity {
  id: string
  name: string
  country: string
}

interface DrawerNote {
  id: string
  author: string
  content: string
  timestamp: string
}

interface DrawerHistoryItem {
  id: string
  previousStatus: string
  newStatus: string
  notes: string
  timestamp: string
}

interface DrawerFollowupTask {
  id: string
  title: string
  dueDate: string
  status: string
}

interface AppFormState {
  id?: string
  studentId: string
  universityId: string
  courseName: string
  intakeTerm: string
  stage: ApplicationStatus
  offerStatus: string
  depositStatus: string
  visaStatus: string
  deadline: string
  tuitionFee: string
  notes: string
}

const EMPTY_APP_FORM: AppFormState = {
  studentId: "",
  universityId: "",
  courseName: "",
  intakeTerm: "Sept 2026",
  stage: "Shortlisted",
  offerStatus: "pending",
  depositStatus: "not_required",
  visaStatus: "not_started",
  deadline: "",
  tuitionFee: "",
  notes: "",
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapDbApp(row: any): ApplicationRow {
  const studentName = row.students
    ? `${row.students.first_name || ""} ${row.students.last_name || ""}`.trim()
    : "Student"
  return {
    id: row.id,
    applicationCode: row.application_ref || `APP-${String(row.id || "").slice(0, 6).toUpperCase()}`,
    studentId: row.student_id || "",
    studentName,
    studentPhone: row.students?.phone || "",
    studentEmail: row.students?.email || "",
    universityId: row.university_id || "",
    university: row.universities?.name || "University",
    country: row.universities?.country || "Study Abroad",
    course: row.course_name || "Degree Program",
    intake: row.intake_term || "Upcoming",
    counsellor: row.profiles?.full_name || "Owner",
    applicationDate: row.submission_date || "",
    deadline: row.deadline || "Rolling",
    rawDeadline: /^\d{4}-\d{2}-\d{2}$/.test(String(row.deadline || "")) ? String(row.deadline) : "",
    status: DB_STAGE_TO_UI[row.status] || "Shortlisted",
    offerStatus:
      row.offer_status === "conditional"
        ? "Conditional"
        : row.offer_status === "unconditional"
        ? "Unconditional"
        : row.offer_status === "declined"
        ? "Declined"
        : "Pending",
    depositStatus:
      row.deposit_status === "paid"
        ? "Paid"
        : row.deposit_status === "pending"
        ? "Pending"
        : "Not Required",
    visaStatus:
      row.visa_status === "granted"
        ? "Granted"
        : row.visa_status === "in_process"
        ? "In Process"
        : row.visa_status === "refused"
        ? "Refused"
        : "Not Started",
    rawOfferStatus: row.offer_status || "pending",
    rawDepositStatus: row.deposit_status || "not_required",
    rawVisaStatus: row.visa_status || "not_started",
    fees: row.tuition_fee || "—",
    notes: row.notes || "",
  }
}

function getStageBadgeText(status: ApplicationStatus): string {
  const idx = PROGRESSIVE_STAGES.indexOf(status)
  if (idx === -1) return "Rejected"
  return `${idx + 1}/11`
}

type AppSortKey =
  | "studentName"
  | "university"
  | "course"
  | "country"
  | "status"
  | "deadline"
  | "counsellor"

const PAGE_SIZE = 25

const APP_LIST_COLUMNS =
  "id, application_ref, student_id, university_id, assigned_counsellor, course_name, intake_term, status, offer_status, deposit_status, visa_status, deadline, submission_date, tuition_fee, notes, created_at, students(first_name, last_name, phone, email), universities(name, country), profiles(full_name)"

export function ApplicationsClientView() {
  const [applications, setApplications] = React.useState<ApplicationRow[]>([])
  const [studentsList, setStudentsList] = React.useState<LookupStudent[]>([])
  const [universitiesList, setUniversitiesList] = React.useState<LookupUniversity[]>([])
  const [loading, setLoading] = React.useState(true)
  const [fetchError, setFetchError] = React.useState<string | null>(null)
  const [viewMode, setViewMode] = React.useState<"table" | "board">("table")
  const [search, setSearch] = React.useState("")
  const [debouncedSearch, setDebouncedSearch] = React.useState("")
  const [countryFilter, setCountryFilter] = React.useState("ALL")
  const [stageFilter, setStageFilter] = React.useState("ALL")
  const [counsellorFilter, setCounsellorFilter] = React.useState("ALL")
  const [sort, setSort] = React.useState<SortState<AppSortKey>>({
    key: "studentName",
    direction: "asc",
  })
  const [page, setPage] = React.useState(1)

  // Detail Drawer state
  const [drawerApp, setDrawerApp] = React.useState<ApplicationRow | null>(null)
  const [drawerLoading, setDrawerLoading] = React.useState(false)
  const [drawerNotes, setDrawerNotes] = React.useState<DrawerNote[]>([])
  const [drawerHistory, setDrawerHistory] = React.useState<DrawerHistoryItem[]>([])
  const [drawerFollowups, setDrawerFollowups] = React.useState<DrawerFollowupTask[]>([])
  const [newDrawerNote, setNewDrawerNote] = React.useState("")
  const [savingNote, setSavingNote] = React.useState(false)
  const [followupTitle, setFollowupTitle] = React.useState("")
  const [followupDate, setFollowupDate] = React.useState("")
  const [savingFollowup, setSavingFollowup] = React.useState(false)

  // Add/Edit Application Modal state
  const [formOpen, setFormOpen] = React.useState(false)
  const [formState, setFormState] = React.useState<AppFormState>(EMPTY_APP_FORM)
  const [formErrors, setFormErrors] = React.useState<Record<string, string>>({})
  const [formDirty, setFormDirty] = React.useState(false)
  const [savingForm, setSavingForm] = React.useState(false)

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(t)
  }, [search])

  const loadLookupOptions = React.useCallback(async () => {
    if (studentsList.length > 0 && universitiesList.length > 0) return
    const supabase = createClient()
    const [stuRes, uniRes] = await Promise.all([
      supabase
        .from("students")
        .select("id, first_name, last_name, phone")
        .order("first_name", { ascending: true })
        .limit(500),
      supabase
        .from("universities")
        .select("id, name, country")
        .order("name", { ascending: true })
        .limit(300),
    ])
    if (stuRes.data) {
      setStudentsList(
        stuRes.data.map((s) => ({
          id: s.id,
          name: `${s.first_name || ""} ${s.last_name || ""}`.trim() || "Student",
          phone: s.phone || "",
        }))
      )
    }
    if (uniRes.data) {
      setUniversitiesList(uniRes.data)
    }
  }, [studentsList.length, universitiesList.length])

  const fetchApplications = React.useCallback(async (force = false) => {
    setFetchError(null)
    try {
      const user = await getCachedAuthUser()
      if (!force) {
        const cached = getCachedQuery<ApplicationRow[]>("applications:list")
        if (cached) {
          setApplications(cached.data)
          setLoading(false)
          if (!cached.isStale) return
        }
      }

      const supabase = createClient()
      const appsRes = await supabase
        .from("applications")
        .select(APP_LIST_COLUMNS)
        .order("created_at", { ascending: false })
        .limit(500)

      if (appsRes.error) {
        setFetchError(appsRes.error.message)
        return
      }

      if (appsRes.data) {
        const mapped = appsRes.data.map(mapDbApp)
        setApplications(mapped)
        setDrawerApp((curr) => (curr ? mapped.find((m) => m.id === curr.id) || curr : null))
        if (user?.id) {
          setCachedQuery("applications:list", mapped, user.id)
        }
      }
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : "Failed to load applications")
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchApplications()
    const supabase = createClient()
    const refresh = () => {
      invalidateCachePrefix("applications:")
      invalidateCachePrefix("today:")
      fetchApplications(true)
    }
    const channel = supabase
      .channel("applications-live-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "applications" }, refresh)
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchApplications])

  React.useEffect(() => {
    setPage(1)
  }, [debouncedSearch, countryFilter, stageFilter, counsellorFilter, sort])

  const loadDrawerDetails = React.useCallback(async (app: ApplicationRow) => {
    setDrawerLoading(true)
    const supabase = createClient()
    const [notesRes, histRes, tasksRes] = await Promise.all([
      supabase
        .from("notes")
        .select("id, content, created_at, profiles(full_name)")
        .eq("application_id", app.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("application_status_history")
        .select("id, previous_status, new_status, notes, created_at")
        .eq("application_id", app.id)
        .order("created_at", { ascending: false })
        .limit(12),
      app.studentId
        ? supabase
            .from("tasks")
            .select("id, title, due_date, status")
            .eq("student_id", app.studentId)
            .in("status", ["pending", "in_progress"])
            .order("due_date", { ascending: true })
            .limit(4)
        : Promise.resolve({ data: [] }),
    ])

    if (notesRes.data) {
      setDrawerNotes(
        (notesRes.data as {
          id: string
          content: string
          created_at: string | null
          profiles?: { full_name?: string | null } | { full_name?: string | null }[] | null
        }[]).map((n) => {
          const prof = Array.isArray(n.profiles) ? n.profiles[0] : n.profiles
          return {
            id: n.id,
            author: prof?.full_name || "Owner",
            content: n.content,
            timestamp: n.created_at ? new Date(n.created_at).toLocaleString("en-IN") : "",
          }
        })
      )
    } else {
      setDrawerNotes([])
    }

    if (histRes.data) {
      setDrawerHistory(
        (histRes.data as {
          id: string
          previous_status: string | null
          new_status: string
          notes: string | null
          created_at: string | null
        }[]).map((h) => ({
          id: h.id,
          previousStatus: h.previous_status ? DB_STAGE_TO_UI[h.previous_status] || h.previous_status : "Created",
          newStatus: DB_STAGE_TO_UI[h.new_status] || h.new_status,
          notes: h.notes || "",
          timestamp: h.created_at ? new Date(h.created_at).toLocaleString("en-IN") : "",
        }))
      )
    } else {
      setDrawerHistory([])
    }

    if (tasksRes.data) {
      setDrawerFollowups(
        (tasksRes.data as {
          id: string
          title: string
          due_date: string | null
          status: string
        }[]).map((t) => ({
          id: t.id,
          title: t.title,
          dueDate: t.due_date ? new Date(t.due_date).toLocaleDateString("en-IN") : "No due date",
          status: t.status,
        }))
      )
    } else {
      setDrawerFollowups([])
    }
    setDrawerLoading(false)
  }, [])

  const openDrawer = (app: ApplicationRow) => {
    setDrawerApp(app)
    setNewDrawerNote("")
    setFollowupTitle("")
    setFollowupDate("")
    loadDrawerDetails(app)
  }

  const countries = React.useMemo(
    () => Array.from(new Set(applications.map((a) => a.country).filter(Boolean))).sort(),
    [applications]
  )
  const counsellors = React.useMemo(
    () => Array.from(new Set(applications.map((a) => a.counsellor).filter(Boolean))).sort(),
    [applications]
  )

  const hasActiveFilters =
    search !== "" || countryFilter !== "ALL" || stageFilter !== "ALL" || counsellorFilter !== "ALL"

  const clearFilters = () => {
    setSearch("")
    setCountryFilter("ALL")
    setStageFilter("ALL")
    setCounsellorFilter("ALL")
  }

  const filteredApps = React.useMemo(() => {
    const q = debouncedSearch.toLowerCase().trim()
    const list = applications.filter((app) => {
      const matchSearch =
        !q ||
        app.university.toLowerCase().includes(q) ||
        app.studentName.toLowerCase().includes(q) ||
        app.course.toLowerCase().includes(q) ||
        app.applicationCode.toLowerCase().includes(q)
      const matchCountry = countryFilter === "ALL" || app.country === countryFilter
      const matchStage = stageFilter === "ALL" || app.status === stageFilter
      const matchCounsellor = counsellorFilter === "ALL" || app.counsellor === counsellorFilter
      return matchSearch && matchCountry && matchStage && matchCounsellor
    })

    const mult = sort.direction === "asc" ? 1 : -1
    return [...list].sort((a, b) => {
      switch (sort.key) {
        case "studentName":
          return a.studentName.localeCompare(b.studentName) * mult
        case "university":
          return a.university.localeCompare(b.university) * mult
        case "course":
          return a.course.localeCompare(b.course) * mult
        case "country":
          return a.country.localeCompare(b.country) * mult
        case "status":
          return a.status.localeCompare(b.status) * mult
        case "deadline":
          return a.deadline.localeCompare(b.deadline) * mult
        case "counsellor":
          return a.counsellor.localeCompare(b.counsellor) * mult
        default:
          return 0
      }
    })
  }, [applications, debouncedSearch, countryFilter, stageFilter, counsellorFilter, sort])

  const pagedApps = React.useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filteredApps.slice(start, start + PAGE_SIZE)
  }, [filteredApps, page])

  const handleStageUpdate = async (appId: string, newStatus: ApplicationStatus) => {
    const target = applications.find((a) => a.id === appId)
    if (!target || target.status === newStatus) return
    const dbStatus = UI_STAGE_TO_DB[newStatus]
    const prevDbStatus = UI_STAGE_TO_DB[target.status]

    setApplications((prev) =>
      prev.map((app) => (app.id === appId ? { ...app, status: newStatus } : app))
    )
    setDrawerApp((curr) => (curr?.id === appId ? { ...curr, status: newStatus } : curr))

    const supabase = createClient()
    const { error } = await supabase
      .from("applications")
      .update({ status: dbStatus, updated_at: new Date().toISOString() })
      .eq("id", appId)

    if (error) {
      setApplications((prev) =>
        prev.map((app) => (app.id === appId ? { ...app, status: target.status } : app))
      )
      setDrawerApp((curr) => (curr?.id === appId ? { ...curr, status: target.status } : curr))
      pwToast.error("Failed to update application stage", error.message)
      return
    }

    await supabase.from("application_status_history").insert([
      {
        application_id: appId,
        previous_status: prevDbStatus,
        new_status: dbStatus,
        notes: `Moved from ${target.status} to ${newStatus}`,
      },
    ])

    invalidateCachePrefix("applications:")
    invalidateCachePrefix("today:")
    pwToast.success(`Moved ${target.studentName}'s application to "${newStatus}"`)
    if (drawerApp?.id === appId) {
      loadDrawerDetails({ ...target, status: newStatus })
    }
  }

  const handleMoveStage = async (appId: string, direction: "next" | "prev") => {
    const target = applications.find((a) => a.id === appId)
    if (!target) return
    const currentIndex = PROGRESSIVE_STAGES.indexOf(target.status)
    if (currentIndex === -1) return
    const newIndex = direction === "next" ? currentIndex + 1 : currentIndex - 1
    if (newIndex < 0 || newIndex >= PROGRESSIVE_STAGES.length) return
    await handleStageUpdate(appId, PROGRESSIVE_STAGES[newIndex])
  }

  const handleAddDrawerNote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!drawerApp || !newDrawerNote.trim()) return
    setSavingNote(true)
    const supabase = createClient()
    const { error } = await supabase.from("notes").insert([
      {
        application_id: drawerApp.id,
        student_id: drawerApp.studentId || null,
        content: newDrawerNote.trim(),
      },
    ])
    setSavingNote(false)
    if (error) {
      pwToast.error("Could not save note", error.message)
      return
    }
    setNewDrawerNote("")
    pwToast.success("Note added")
    loadDrawerDetails(drawerApp)
  }

  const handleScheduleFollowup = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!drawerApp || !drawerApp.studentId || !followupTitle.trim()) return
    setSavingFollowup(true)
    const supabase = createClient()
    const { error } = await supabase.from("tasks").insert([
      {
        title: followupTitle.trim(),
        student_id: drawerApp.studentId,
        due_date: followupDate ? new Date(`${followupDate}T10:00:00+05:30`).toISOString() : null,
        category: "follow_up",
        priority: "medium",
        status: "pending",
      },
    ])
    setSavingFollowup(false)
    if (error) {
      pwToast.error("Could not schedule follow-up", error.message)
      return
    }
    setFollowupTitle("")
    setFollowupDate("")
    pwToast.success("Follow-up scheduled")
    loadDrawerDetails(drawerApp)
  }

  const openCreateModal = () => {
    void loadLookupOptions()
    setFormState(EMPTY_APP_FORM)
    setFormErrors({})
    setFormDirty(false)
    setFormOpen(true)
  }

  const openEditModal = (app: ApplicationRow) => {
    void loadLookupOptions()
    setFormState({
      id: app.id,
      studentId: app.studentId,
      universityId: app.universityId,
      courseName: app.course,
      intakeTerm: app.intake === "Upcoming" ? "" : app.intake,
      stage: app.status,
      offerStatus: app.rawOfferStatus,
      depositStatus: app.rawDepositStatus,
      visaStatus: app.rawVisaStatus,
      deadline: app.rawDeadline,
      tuitionFee: app.fees === "—" ? "" : app.fees,
      notes: app.notes,
    })
    setFormErrors({})
    setFormDirty(false)
    setFormOpen(true)
  }

  const updateFormField = <K extends keyof AppFormState>(key: K, value: AppFormState[K]) => {
    setFormState((prev) => ({ ...prev, [key]: value }))
    setFormDirty(true)
    if (formErrors[key]) {
      setFormErrors((prev) => {
        const next = { ...prev }
        delete next[key]
        return next
      })
    }
  }

  const handleSaveApplication = async (e: React.FormEvent) => {
    e.preventDefault()
    const errors: Record<string, string> = {}
    if (!formState.studentId) errors.studentId = "Please select a student."
    if (!formState.universityId) errors.universityId = "Please select a university."
    if (!formState.courseName.trim()) errors.courseName = "Course name is required."

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors)
      return
    }

    setSavingForm(true)
    const supabase = createClient()
    const dbStatus = UI_STAGE_TO_DB[formState.stage] || "university_shortlisted"
    const payload = {
      student_id: formState.studentId,
      university_id: formState.universityId,
      course_name: formState.courseName.trim(),
      intake_term: formState.intakeTerm.trim() || "Sept 2026",
      status: dbStatus,
      offer_status: formState.offerStatus,
      deposit_status: formState.depositStatus,
      visa_status: formState.visaStatus,
      deadline: formState.deadline.trim() || null,
      tuition_fee: formState.tuitionFee.trim() || null,
      notes: formState.notes.trim() || null,
      updated_at: new Date().toISOString(),
    }

    if (formState.id) {
      const existing = applications.find((a) => a.id === formState.id)
      const { error } = await supabase
        .from("applications")
        .update(payload)
        .eq("id", formState.id)

      setSavingForm(false)
      if (error) {
        pwToast.error("Failed to update application", error.message)
        return
      }

      if (existing && existing.status !== formState.stage) {
        await supabase.from("application_status_history").insert([
          {
            application_id: formState.id,
            previous_status: UI_STAGE_TO_DB[existing.status],
            new_status: dbStatus,
            notes: `Updated via application editor`,
          },
        ])
      }
      pwToast.success("Application updated")
    } else {
      const refCode = `APP-${Math.floor(100000 + Math.random() * 900000)}`
      const { data: created, error } = await supabase
        .from("applications")
        .insert([{ ...payload, application_ref: refCode }])
        .select("id")
        .single()

      setSavingForm(false)
      if (error) {
        pwToast.error("Failed to create application", error.message)
        return
      }

      if (created?.id) {
        await supabase.from("application_status_history").insert([
          {
            application_id: created.id,
            previous_status: null,
            new_status: dbStatus,
            notes: "Application created",
          },
        ])
      }
      pwToast.success("Application created")
    }

    setFormDirty(false)
    setFormOpen(false)
    invalidateCachePrefix("applications:")
    invalidateCachePrefix("today:")
    fetchApplications(true)
  }

  const handleExportCSV = () => {
    const headers = [
      "Application Code",
      "Student",
      "University",
      "Course",
      "Country",
      "Stage",
      "Next Action",
      "Deadline",
      "Counsellor",
    ]
    const rows = filteredApps.map((a) => [
      a.applicationCode,
      `"${a.studentName}"`,
      `"${a.university}"`,
      `"${a.course}"`,
      `"${a.country}"`,
      a.status,
      `"${STAGE_NEXT_ACTION[a.status]}"`,
      `"${a.deadline}"`,
      `"${a.counsellor}"`,
    ])
    const csvContent =
      "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `pathway_applications_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    pwToast.success(`Exported ${filteredApps.length} applications`)
  }

  const handleDeleteApplication = async (id: string, code: string) => {
    if (!window.confirm(`Are you sure you want to delete application "${code}"?`)) {
      return
    }
    const supabase = createClient()
    const { error } = await supabase.from("applications").delete().eq("id", id)
    if (error) {
      pwToast.error("Failed to delete application", error.message)
      return
    }
    invalidateCachePrefix("applications:")
    invalidateCachePrefix("today:")
    setApplications((prev) => prev.filter((a) => a.id !== id))
    if (drawerApp?.id === id) setDrawerApp(null)
    pwToast.success(`Application "${code}" deleted`)
  }

  const viewTabs = [
    { value: "table", label: "Table View" },
    { value: "board", label: "Stage Board" },
  ]

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)]">Applications</h1>
          <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-0.5">
            Track admissions across 11 progressive stages plus rejected outcomes.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <PwTabs
            ariaLabel="Applications view mode"
            items={viewTabs}
            value={viewMode}
            onValueChange={(v) => setViewMode(v as "table" | "board")}
          />
          <PwButton type="button" variant="secondary" size="sm" onClick={handleExportCSV}>
            <Download className="h-4 w-4" />
            Export CSV
          </PwButton>
          <PwButton type="button" variant="primary" size="sm" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            New Application
          </PwButton>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="glass-panel p-4">
        <div className="relative z-[3] flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="flex-1 min-w-0">
            <PwInput
              aria-label="Search applications"
              placeholder="Search by student, university, course or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <div className="w-full sm:w-40">
              <PwSelect
                aria-label="Filter by country"
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
              >
                <option value="ALL">All Countries</option>
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </PwSelect>
            </div>

            <div className="w-full sm:w-44">
              <PwSelect
                aria-label="Filter by stage"
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
              >
                <option value="ALL">All Stages</option>
                {ALL_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </PwSelect>
            </div>

            <div className="w-full sm:w-40">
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

      {/* Main Content */}
      {loading ? (
        <PwTableSkeleton rows={8} columns={6} />
      ) : fetchError ? (
        <PwErrorState
          title="Could not load applications"
          message={fetchError}
          onRetry={fetchApplications}
        />
      ) : applications.length === 0 ? (
        <PwEmptyState
          icon={FileText}
          title="No applications yet"
          description="Create a student application to track university admissions and visa stages."
          actionLabel="New Application"
          onAction={openCreateModal}
        />
      ) : filteredApps.length === 0 ? (
        <PwEmptyState
          icon={Search}
          title="No applications match your filters"
          description="Try clearing the search query or stage filters to view applications."
          actionLabel="Clear filters"
          onAction={clearFilters}
        />
      ) : viewMode === "table" ? (
        <div className="gymos-table overflow-hidden">
          <div className="relative z-[3]">
          {/* Mobile Card List (< 768px) */}
          <div className="md:hidden divide-y divide-[#8F8270]/15">
            {pagedApps.map((app) => {
              const digits = app.studentPhone.replace(/[^0-9]/g, "")
              return (
                <div
                  key={app.id}
                  onClick={() => openDrawer(app)}
                  className="p-3.5 space-y-2.5 active:bg-white/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <p className="text-[14.5px] font-semibold text-[var(--pw-ink)] break-words leading-snug">
                        {app.studentName}
                      </p>
                      <p className="text-[12.5px] font-medium text-[var(--pw-ink-secondary)] mt-0.5 break-words">
                        {app.university}
                      </p>
                      <p className="text-[11.5px] text-[var(--pw-ink-muted)] mt-0.5 break-words">
                        {app.course} · {app.country} · {app.intake}
                      </p>
                    </div>
                    <PwStatusBadge status={app.status} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[var(--pw-ink-secondary)]">
                    <span className="truncate max-w-[200px]">{STAGE_NEXT_ACTION[app.status]}</span>
                    <span className="tabular-nums font-medium shrink-0">Due: {app.deadline}</span>
                  </div>

                  <div
                    className="flex flex-wrap items-center justify-between gap-2 pt-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1.5">
                      {app.studentPhone && (
                        <>
                          <a
                            href={`tel:${app.studentPhone}`}
                            className="h-9 px-3 rounded-full border border-[var(--pw-border)] bg-[var(--pw-surface)] text-[var(--pw-ink)] inline-flex items-center gap-1.5 text-[12px] font-medium"
                            aria-label={`Call ${app.studentName}`}
                          >
                            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Call</span>
                          </a>
                          <a
                            href={`https://wa.me/${digits}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-9 px-3 rounded-full border border-[var(--pw-border)] bg-[var(--pw-success-soft)] text-[var(--pw-success)] inline-flex items-center gap-1.5 text-[12px] font-medium"
                            aria-label={`WhatsApp ${app.studentName}`}
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Chat</span>
                          </a>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <PwButton
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => openEditModal(app)}
                        className="h-9 rounded-full"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </PwButton>
                      <PwButton
                        size="icon"
                        variant="ghost"
                        onClick={() => handleDeleteApplication(app.id, app.applicationCode)}
                        aria-label={`Delete application ${app.applicationCode}`}
                      >
                        <Trash2 className="h-4 w-4 text-[var(--pw-danger)]" />
                      </PwButton>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-[14px] tabular-nums">
              <thead>
                <tr className="border-b border-[#8F8270]/20 text-[#77736C]">
                  <SortableHead
                    label="Student"
                    active={sort.key === "studentName"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "studentName"))}
                    className="pl-5"
                  />
                  <SortableHead
                    label="University"
                    active={sort.key === "university"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "university"))}
                  />
                  <SortableHead
                    label="Course"
                    active={sort.key === "course"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "course"))}
                  />
                  <SortableHead
                    label="Country"
                    active={sort.key === "country"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "country"))}
                  />
                  <SortableHead
                    label="Stage"
                    active={sort.key === "status"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "status"))}
                  />
                  <th className="py-3 px-3 text-[12px] font-semibold text-[var(--pw-ink-muted)] whitespace-nowrap">
                    Next action
                  </th>
                  <SortableHead
                    label="Deadline"
                    active={sort.key === "deadline"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "deadline"))}
                  />
                  <SortableHead
                    label="Counsellor"
                    active={sort.key === "counsellor"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "counsellor"))}
                  />
                  <th className="py-3 px-5 text-right text-[12px] font-semibold text-[var(--pw-ink-muted)]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#8F8270]/15">
                {pagedApps.map((app) => {
                  const digits = app.studentPhone.replace(/[^0-9]/g, "")
                  return (
                    <tr
                      key={app.id}
                      onClick={() => openDrawer(app)}
                      className="hover:bg-white/45 cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-5 font-medium text-[var(--pw-ink)]">
                        {app.studentId ? (
                          <Link
                            href={`/students/${app.studentId}`}
                            onClick={(e) => e.stopPropagation()}
                            className="hover:text-[var(--pw-orange-text)] transition-colors"
                          >
                            {app.studentName}
                          </Link>
                        ) : (
                          app.studentName
                        )}
                        <span className="block text-[11px] text-[var(--pw-ink-muted)] mt-0.5">
                          {app.applicationCode}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 font-medium text-[var(--pw-ink)]">
                        {app.university}
                      </td>
                      <td className="py-3.5 px-3">
                        <span className="text-[var(--pw-ink)] block">{app.course}</span>
                        <span className="text-[12px] text-[var(--pw-ink-muted)]">{app.intake}</span>
                      </td>
                      <td className="py-3.5 px-3 text-[var(--pw-ink-secondary)] whitespace-nowrap">
                        {app.country}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <PwStatusBadge status={app.status} />
                          <span className="text-[11px] text-[var(--pw-ink-muted)]">
                            Stage {getStageBadgeText(app.status)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-[12px] text-[var(--pw-ink-secondary)] max-w-[190px]">
                        {STAGE_NEXT_ACTION[app.status]}
                      </td>
                      <td className="py-3.5 px-3 text-[12px] text-[var(--pw-ink-secondary)] whitespace-nowrap">
                        {app.deadline}
                      </td>
                      <td className="py-3.5 px-3 text-[12px] text-[var(--pw-ink)] whitespace-nowrap">
                        {app.counsellor}
                      </td>
                      <td
                        className="py-3.5 px-5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          {app.studentPhone && (
                            <>
                              <PwButton size="icon" variant="ghost" asChild title="Call Student">
                                <a href={`tel:${app.studentPhone}`} aria-label={`Call ${app.studentName}`}>
                                  <Phone className="h-3.5 w-3.5" />
                                </a>
                              </PwButton>
                              <a
                                href={`https://wa.me/${digits}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="WhatsApp Student"
                                aria-label={`WhatsApp ${app.studentName}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--pw-success)] hover:bg-[var(--pw-success-subtle)] transition-colors"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                              </a>
                            </>
                          )}
                          <PwButton
                            size="icon"
                            variant="ghost"
                            onClick={() => openEditModal(app)}
                            title="Edit Application"
                            aria-label={`Edit ${app.applicationCode}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </PwButton>
                          <PwButton
                            size="icon"
                            variant="ghost"
                            onClick={() => handleDeleteApplication(app.id, app.applicationCode)}
                            title="Delete Application"
                            aria-label={`Delete application ${app.applicationCode}`}
                          >
                            <Trash2 className="h-3.5 w-3.5 text-[var(--pw-danger)]" />
                          </PwButton>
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
            totalItems={filteredApps.length}
            onPageChange={setPage}
          />
          </div>
        </div>
      ) : (
        /* Stage Board View: 4 grouped columns */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {BOARD_GROUPS.map((group) => {
            const colApps = filteredApps.filter((a) => group.stages.includes(a.status))

            return (
              <div
                key={group.id}
                className="glass-panel flex flex-col min-w-0 overflow-hidden"
              >
                <div className="relative z-[3] flex flex-col min-w-0">
                <div className="px-5 py-4 border-b border-[#8F8270]/20 bg-white/30 flex items-center justify-between gap-2">
                  <h2 className="font-display text-[14px] font-bold text-[#33312E] truncate">
                    {group.title}
                  </h2>
                  <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-[#E99445]/18 border border-[#E99445]/30 px-2 text-[12px] font-bold text-[#B45D14] tabular-nums">
                    {colApps.length}
                  </span>
                </div>

                <div className="p-3.5 space-y-3">
                  {colApps.length === 0 ? (
                    <div className="py-8 text-center text-[12px] text-[#77736C] border border-dashed border-[#8F8270]/30 rounded-[18px]">
                      No applications
                    </div>
                  ) : (
                    colApps.map((app) => {
                      const stageIdx = PROGRESSIVE_STAGES.indexOf(app.status)
                      const digits = app.studentPhone.replace(/[^0-9]/g, "")
                      return (
                        <div
                          key={app.id}
                          onClick={() => openDrawer(app)}
                          className="glass-card glass-card-interactive p-3.5 cursor-pointer space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[14px] font-semibold text-[var(--pw-ink)] truncate">
                                {app.studentName}
                              </p>
                              <p className="text-[12px] text-[var(--pw-ink-secondary)] truncate">
                                {app.university}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDeleteApplication(app.id, app.applicationCode)
                              }}
                              className="p-1.5 rounded-full text-[var(--pw-ink-muted)] hover:text-[var(--pw-danger)] hover:bg-[var(--pw-danger-subtle)] shrink-0"
                              title="Delete Application"
                              aria-label={`Delete application ${app.applicationCode}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <p className="text-[12px] font-medium text-[var(--pw-ink)] truncate">
                            {app.course}
                          </p>

                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <PwStatusBadge status={app.status} />
                            <span className="text-[11px] font-medium text-[var(--pw-ink-muted)] tabular-nums">
                              {stageIdx !== -1 ? `Stage ${getStageBadgeText(app.status)}` : "Closed"}
                            </span>
                          </div>

                          <div
                            className="pt-2.5 border-t border-[var(--pw-border)] flex items-center justify-between gap-2 text-[12px] text-[var(--pw-ink-secondary)]"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center gap-1 min-w-0">
                              {app.studentPhone && (
                                <>
                                  <a
                                    href={`tel:${app.studentPhone}`}
                                    aria-label={`Call ${app.studentName}`}
                                    className="p-1 rounded-full hover:bg-[var(--pw-canvas)] text-[var(--pw-ink-secondary)]"
                                  >
                                    <Phone className="h-3.5 w-3.5" />
                                  </a>
                                  <a
                                    href={`https://wa.me/${digits}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`WhatsApp ${app.studentName}`}
                                    className="p-1 rounded-full hover:bg-[var(--pw-success-subtle)] text-[var(--pw-success)]"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                  </a>
                                </>
                              )}
                              <span className="truncate">{app.country}</span>
                            </div>
                            {stageIdx !== -1 && (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleMoveStage(app.id, "prev")}
                                  disabled={stageIdx === 0}
                                  className="p-1 rounded-full hover:bg-[var(--pw-canvas)] disabled:opacity-30"
                                  title="Previous stage"
                                  aria-label="Previous stage"
                                >
                                  <ArrowLeft className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleMoveStage(app.id, "next")}
                                  disabled={stageIdx === PROGRESSIVE_STAGES.length - 1}
                                  className="p-1 rounded-full text-[var(--pw-orange-text)] hover:bg-[var(--pw-orange-subtle)] disabled:opacity-30"
                                  title="Next stage"
                                  aria-label="Next stage"
                                >
                                  <ArrowRight className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Detail Drawer */}
      <PwDrawer
        open={Boolean(drawerApp)}
        onOpenChange={(open) => {
          if (!open) setDrawerApp(null)
        }}
        title={drawerApp ? drawerApp.university : ""}
        description={
          drawerApp ? `${drawerApp.applicationCode} • ${drawerApp.studentName}` : undefined
        }
        width="md"
        footer={
          drawerApp ? (
            <div className="flex items-center justify-between gap-2 w-full">
              <PwButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  const target = drawerApp
                  setDrawerApp(null)
                  openEditModal(target)
                }}
              >
                <Pencil className="h-3.5 w-3.5" /> Edit Application
              </PwButton>
              <PwButton variant="dark" size="sm" asChild>
                <Link href={`/applications/${drawerApp.id}`}>
                  Full Details <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </PwButton>
            </div>
          ) : null
        }
      >
        {drawerApp && (
          <div className="space-y-6">
            {/* Student Contact Card */}
            <div className="pw-liquid-well p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-medium text-[var(--pw-ink-muted)]">Applicant</p>
                  {drawerApp.studentId ? (
                    <Link
                      href={`/students/${drawerApp.studentId}`}
                      className="text-[15px] font-bold text-[var(--pw-ink)] hover:text-[var(--pw-orange-text)]"
                    >
                      {drawerApp.studentName}
                    </Link>
                  ) : (
                    <p className="text-[15px] font-bold text-[var(--pw-ink)]">
                      {drawerApp.studentName}
                    </p>
                  )}
                  <p className="text-[12px] text-[var(--pw-ink-secondary)] mt-0.5">
                    {drawerApp.course} • {drawerApp.intake}
                  </p>
                </div>
                <PwStatusBadge status={drawerApp.status} />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {drawerApp.studentPhone && (
                  <>
                    <PwButton variant="secondary" size="sm" asChild>
                      <a href={`tel:${drawerApp.studentPhone}`}>
                        <Phone className="h-3.5 w-3.5" /> Call
                      </a>
                    </PwButton>
                    <a
                      href={`https://wa.me/${drawerApp.studentPhone.replace(/[^0-9]/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 h-8 rounded-full text-[12px] font-medium bg-[var(--pw-success-subtle)] text-[var(--pw-success)] border border-[rgba(244,162,97,0.34)] hover:opacity-90"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                    </a>
                  </>
                )}
                {drawerApp.studentEmail && (
                  <PwButton variant="secondary" size="sm" asChild>
                    <a href={`mailto:${drawerApp.studentEmail}`}>
                      <Mail className="h-3.5 w-3.5" /> Email
                    </a>
                  </PwButton>
                )}
              </div>
            </div>

            {/* Stage Selector & Summary */}
            <div className="space-y-3">
              <PwSelect
                label="Application Stage"
                value={drawerApp.status}
                onChange={(e) =>
                  handleStageUpdate(drawerApp.id, e.target.value as ApplicationStatus)
                }
              >
                {ALL_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </PwSelect>

              <div className="grid grid-cols-2 gap-3 text-[12px] pw-liquid-well p-3.5">
                <div>
                  <span className="text-[var(--pw-ink-muted)] block">Offer Decision</span>
                  <strong className="text-[var(--pw-ink)]">{drawerApp.offerStatus}</strong>
                </div>
                <div>
                  <span className="text-[var(--pw-ink-muted)] block">Deposit Status</span>
                  <strong className="text-[var(--pw-ink)]">{drawerApp.depositStatus}</strong>
                </div>
                <div>
                  <span className="text-[var(--pw-ink-muted)] block">Deadline</span>
                  <strong className="text-[var(--pw-ink)] tabular-nums">{drawerApp.deadline}</strong>
                </div>
                <div>
                  <span className="text-[var(--pw-ink-muted)] block">Tuition Fee</span>
                  <strong className="text-[var(--pw-ink)] tabular-nums">{drawerApp.fees}</strong>
                </div>
              </div>
            </div>

            {/* Next Follow-up */}
            {drawerApp.studentId && (
              <div className="space-y-3 pt-2 border-t border-[var(--pw-border)]">
                <h3 className="text-[13px] font-semibold text-[var(--pw-ink)] flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-[var(--pw-orange-text)]" /> Next Follow-up
                </h3>
                {drawerLoading ? (
                  <p className="text-[12px] text-[var(--pw-ink-muted)]">Loading follow-ups...</p>
                ) : drawerFollowups.length === 0 ? (
                  <p className="text-[12px] text-[var(--pw-ink-muted)]">
                    No open follow-up tasks for this student.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {drawerFollowups.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between gap-2 rounded-[12px] border border-[var(--pw-border)] px-3 py-2 text-[12px]"
                      >
                        <span className="font-medium text-[var(--pw-ink)] break-words [overflow-wrap:anywhere] min-w-0">{t.title}</span>
                        <span className="text-[var(--pw-ink-muted)] tabular-nums shrink-0">
                          {t.dueDate}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                <form onSubmit={handleScheduleFollowup} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2">
                    <PwInput
                      aria-label="Follow-up task title"
                      placeholder="Schedule next follow-up..."
                      value={followupTitle}
                      onChange={(e) => setFollowupTitle(e.target.value)}
                    />
                  </div>
                  <PwInput
                    aria-label="Follow-up date"
                    type="date"
                    value={followupDate}
                    onChange={(e) => setFollowupDate(e.target.value)}
                  />
                  <div className="sm:col-span-3 flex justify-end">
                    <PwButton
                      type="submit"
                      variant="secondary"
                      size="sm"
                      loading={savingFollowup}
                      disabled={!followupTitle.trim()}
                    >
                      Add Follow-up
                    </PwButton>
                  </div>
                </form>
              </div>
            )}

            {/* Notes */}
            <div className="space-y-3 pt-2 border-t border-[var(--pw-border)]">
              <h3 className="text-[13px] font-semibold text-[var(--pw-ink)]">
                Application Notes ({drawerNotes.length})
              </h3>
              <form onSubmit={handleAddDrawerNote} className="space-y-2">
                <PwTextarea
                  aria-label="Add application note"
                  placeholder="Write a note on this application..."
                  rows={2}
                  value={newDrawerNote}
                  onChange={(e) => setNewDrawerNote(e.target.value)}
                />
                <div className="flex justify-end">
                  <PwButton
                    type="submit"
                    variant="primary"
                    size="sm"
                    loading={savingNote}
                    disabled={!newDrawerNote.trim()}
                  >
                    <Send className="h-3.5 w-3.5" /> Add Note
                  </PwButton>
                </div>
              </form>

              {drawerLoading ? (
                <p className="text-[12px] text-[var(--pw-ink-muted)]">Loading notes...</p>
              ) : drawerNotes.length === 0 ? (
                <p className="text-[12px] text-[var(--pw-ink-muted)]">No application notes yet.</p>
              ) : (
                <div className="space-y-2">
                  {drawerNotes.map((n) => (
                    <div
                      key={n.id}
                      className="rounded-[12px] border border-[var(--pw-border)] bg-[var(--pw-canvas)]/50 p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] text-[var(--pw-ink-muted)]">
                        <strong className="text-[var(--pw-ink)]">{n.author}</strong>
                        <span className="tabular-nums">{n.timestamp}</span>
                      </div>
                      <p className="text-[12px] text-[var(--pw-ink-secondary)] whitespace-pre-wrap">
                        {n.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Activity History */}
            <div className="space-y-3 pt-2 border-t border-[var(--pw-border)]">
              <h3 className="text-[13px] font-semibold text-[var(--pw-ink)] flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[var(--pw-ink-muted)]" /> Stage History
              </h3>
              {drawerLoading ? (
                <p className="text-[12px] text-[var(--pw-ink-muted)]">Loading history...</p>
              ) : drawerHistory.length === 0 ? (
                <p className="text-[12px] text-[var(--pw-ink-muted)]">
                  No stage transitions logged yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {drawerHistory.map((h) => (
                    <div
                      key={h.id}
                      className="rounded-[12px] border border-[var(--pw-border)] p-3 text-[12px] space-y-0.5"
                    >
                      <p className="font-semibold text-[var(--pw-ink)]">
                        {h.previousStatus} → {h.newStatus}
                      </p>
                      {h.notes && <p className="text-[var(--pw-ink-secondary)]">{h.notes}</p>}
                      <p className="text-[11px] text-[var(--pw-ink-muted)] tabular-nums">
                        {h.timestamp}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </PwDrawer>

      {/* Add / Edit Application Modal */}
      <PwModal
        open={formOpen}
        onOpenChange={(open) => {
          if (!open && formDirty && !window.confirm("Discard unsaved application changes?")) return
          setFormOpen(open)
        }}
        title={formState.id ? "Edit Application" : "New University Application"}
        description={
          formState.id
            ? "Update admission details, stage, and decisions."
            : "Link a student to a university course application."
        }
        size="lg"
      >
        <form noValidate onSubmit={handleSaveApplication} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PwSelect
              label="Student *"
              value={formState.studentId}
              onChange={(e) => updateFormField("studentId", e.target.value)}
              error={formErrors.studentId}
            >
              <option value="">Select student...</option>
              {studentsList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </PwSelect>

            <UniversitySearchCombobox
              id="app-university-search"
              label="University *"
              valueId={formState.universityId}
              valueLabel={
                (() => {
                  const found = universitiesList.find((u) => u.id === formState.universityId)
                  return found ? `${found.name} (${found.country})` : ""
                })()
              }
              error={formErrors.universityId}
              onSelect={(uni) => {
                if (!uni) {
                  updateFormField("universityId", "")
                  return
                }
                setUniversitiesList((prev) =>
                  prev.some((u) => u.id === uni.id) ? prev : [...prev, uni]
                )
                updateFormField("universityId", uni.id)
              }}
            />

            <PwInput
              label="Course Name *"
              value={formState.courseName}
              onChange={(e) => updateFormField("courseName", e.target.value)}
              placeholder="e.g. MSc Data Science"
              error={formErrors.courseName}
            />

            <PwInput
              label="Intake Term"
              value={formState.intakeTerm}
              onChange={(e) => updateFormField("intakeTerm", e.target.value)}
              placeholder="e.g. Sept 2026"
            />

            <PwSelect
              label="Stage"
              value={formState.stage}
              onChange={(e) => updateFormField("stage", e.target.value as ApplicationStatus)}
            >
              {ALL_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </PwSelect>

            <PwInput
              label="Application Deadline"
              type="date"
              value={formState.deadline}
              onChange={(e) => updateFormField("deadline", e.target.value)}
            />

            <PwSelect
              label="Offer Decision"
              value={formState.offerStatus}
              onChange={(e) => updateFormField("offerStatus", e.target.value)}
            >
              <option value="pending">Pending</option>
              <option value="conditional">Conditional</option>
              <option value="unconditional">Unconditional</option>
              <option value="declined">Declined</option>
            </PwSelect>

            <PwSelect
              label="Deposit Status"
              value={formState.depositStatus}
              onChange={(e) => updateFormField("depositStatus", e.target.value)}
            >
              <option value="not_required">Not Required</option>
              <option value="pending">Pending</option>
              <option value="paid">Paid</option>
            </PwSelect>

            <PwSelect
              label="Visa Status"
              value={formState.visaStatus}
              onChange={(e) => updateFormField("visaStatus", e.target.value)}
            >
              <option value="not_started">Not Started</option>
              <option value="in_process">In Process</option>
              <option value="granted">Granted</option>
              <option value="refused">Refused</option>
            </PwSelect>

            <PwInput
              label="Tuition Fee"
              value={formState.tuitionFee}
              onChange={(e) => updateFormField("tuitionFee", e.target.value)}
              placeholder="e.g. £18,500 / year"
            />
          </div>

          <PwTextarea
            label="Application Notes"
            rows={3}
            value={formState.notes}
            onChange={(e) => updateFormField("notes", e.target.value)}
            placeholder="Scholarship eligibility, conditions, or internal notes..."
          />

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-[var(--pw-border)]">
            <PwButton
              type="button"
              variant="secondary"
              onClick={() => {
                if (formDirty && !window.confirm("Discard unsaved application changes?")) return
                setFormDirty(false)
                setFormOpen(false)
              }}
            >
              Cancel
            </PwButton>
            <PwButton type="submit" variant="primary" loading={savingForm}>
              {formState.id ? "Save Changes" : "Create Application"}
            </PwButton>
          </div>
        </form>
      </PwModal>
    </div>
  )
}
