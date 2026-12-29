"use client"

import * as React from "react"
import { useSearchParams } from "next/navigation"
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react"
import type { CRMTask } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import { triggerRemotePush } from "@/lib/notifications/push-service"
import {
  getCachedAuthUser,
  getCachedQuery,
  invalidateCachePrefix,
  setCachedQuery,
} from "@/lib/cache/crm-cache"
import { DatePicker } from "@/components/ui/date-picker"
import { TimePicker } from "@/components/ui/time-picker"
import {
  ListPagination,
  SortableHead,
  SortState,
  toggleSort,
} from "@/components/ui/data-table-controls"
import {
  combineIstDateTimeToIso,
  formatIstDate,
  formatIstTime,
  toIstDateKey,
  toIstTime24,
} from "@/lib/date-time"
import {
  PwButton,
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

const TASK_CATEGORIES = [
  "Call follow-up",
  "WhatsApp follow-up",
  "Email follow-up",
  "Document reminder",
  "Application reminder",
  "Visa reminder",
  "Custom task",
] as const

const FOLLOWUP_CATEGORIES = new Set<string>([
  "Call follow-up",
  "WhatsApp follow-up",
  "Email follow-up",
])

const CATEGORY_UI_TO_DB: Record<string, string> = {
  "Call follow-up": "follow_up",
  "Follow-up Call": "follow_up",
  "WhatsApp follow-up": "whatsapp_follow_up",
  "Email follow-up": "email_follow_up",
  "Document reminder": "document_collection",
  "Document Request": "document_collection",
  "Application reminder": "application_submission",
  "Application Submission": "application_submission",
  "Interview Prep": "interview_prep",
  "Visa reminder": "visa_filing",
  "Visa Filing": "visa_filing",
  "Fee Reminder": "fee_reminder",
  "Custom task": "custom",
}

const CATEGORY_DB_TO_UI: Record<string, string> = {
  follow_up: "Call follow-up",
  whatsapp_follow_up: "WhatsApp follow-up",
  email_follow_up: "Email follow-up",
  document_collection: "Document reminder",
  application_submission: "Application reminder",
  interview_prep: "Call follow-up",
  visa_filing: "Visa reminder",
  fee_reminder: "Custom task",
  custom: "Custom task",
}

interface TaskRow extends CRMTask {
  assignedToId?: string
  linkedPersonValue?: string
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapDbTask(row: any): TaskRow {
  const due = row.due_date ? new Date(row.due_date) : new Date()
  const isOverdue = row.status !== "completed" && due.getTime() < Date.now()
  const studentName = row.students
    ? `${row.students.first_name || ""} ${row.students.last_name || ""}`.trim()
    : ""
  const entityName = studentName || row.leads?.full_name || "General"
  const linkedPersonValue = row.student_id
    ? `student:${row.student_id}`
    : row.lead_id
    ? `lead:${row.lead_id}`
    : ""

  return {
    id: row.id,
    title: row.title,
    description: row.description || "",
    assignedStaff: row.profiles?.full_name || "Owner",
    assignedToId: row.assigned_to || undefined,
    entityType: row.student_id ? "Student" : "Lead",
    entityId: row.student_id || row.lead_id || "",
    entityName,
    linkedPersonValue,
    dueDate: row.due_date || new Date().toISOString(),
    dueTime: toIstTime24(due),
    priority:
      row.priority === "urgent"
        ? "Urgent"
        : row.priority === "high"
        ? "High"
        : row.priority === "low"
        ? "Low"
        : "Medium",
    status:
      row.status === "completed"
        ? "Completed"
        : isOverdue
        ? "Overdue"
        : row.status === "in_progress"
        ? "In Progress"
        : "Pending",
    category: (CATEGORY_DB_TO_UI[row.category] || "Call follow-up") as CRMTask["category"],
    notes: row.description || undefined,
  }
}

interface PersonOption {
  value: string
  label: string
  kind: "student" | "lead"
  id: string
  name: string
}

interface OwnerOption {
  id: string
  name: string
}

type TimeView = "overdue" | "today" | "upcoming" | "all" | "completed"
type TaskSortKey = "title" | "entityName" | "category" | "assignedStaff" | "priority" | "dueDate"

const TASK_PRIORITY_RANK: Record<string, number> = { Urgent: 4, High: 3, Medium: 2, Low: 1 }
const PAGE_SIZE = 25

const TASK_LIST_COLUMNS =
  "id, title, description, assigned_to, student_id, lead_id, due_date, priority, category, status, profiles(full_name), students(first_name, last_name), leads(full_name)"

interface TaskFormState {
  id?: string
  title: string
  dueDate: string
  dueTimeVal: string
  category: string
  assignedToId: string
  linkedPerson: string
  priority: CRMTask["priority"]
  description: string
}

const getEmptyForm = (defaultOwnerId = ""): TaskFormState => ({
  title: "",
  dueDate: toIstDateKey(new Date()),
  dueTimeVal: "11:30",
  category: "Call follow-up",
  assignedToId: defaultOwnerId,
  linkedPerson: "",
  priority: "Medium",
  description: "",
})

export function TasksClientView({ defaultCategory }: { defaultCategory?: string }) {
  const searchParams = useSearchParams()
  const filterParam = searchParams.get("filter")
  const resolvedDefaultCategory =
    defaultCategory || (filterParam === "followups" ? "ALL_FOLLOWUPS" : undefined)

  const [tasks, setTasks] = React.useState<TaskRow[]>([])
  const [loading, setLoading] = React.useState(true)
  const [fetchError, setFetchError] = React.useState<string | null>(null)

  const [viewTab, setViewTab] = React.useState<TimeView>(resolvedDefaultCategory ? "all" : "today")
  const [search, setSearch] = React.useState("")
  const [debouncedSearch, setDebouncedSearch] = React.useState("")
  const [priorityFilter, setPriorityFilter] = React.useState("ALL")
  const [staffFilter, setStaffFilter] = React.useState("ALL")
  const [categoryFilter, setCategoryFilter] = React.useState(resolvedDefaultCategory || "ALL")
  const [sort, setSort] = React.useState<SortState<TaskSortKey>>({
    key: "dueDate",
    direction: "asc",
  })
  const [page, setPage] = React.useState(1)

  const [modalOpen, setModalOpen] = React.useState(false)
  const [formState, setFormState] = React.useState<TaskFormState>(() => getEmptyForm())
  const [taskErrors, setTaskErrors] = React.useState<Record<string, string>>({})
  const [taskDirty, setTaskDirty] = React.useState(false)
  const [savingTask, setSavingTask] = React.useState(false)

  const [people, setPeople] = React.useState<PersonOption[]>([])
  const [owners, setOwners] = React.useState<OwnerOption[]>([])

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(t)
  }, [search])

  const fetchTasks = React.useCallback(async (force = false) => {
    setFetchError(null)
    try {
      const user = await getCachedAuthUser()
      if (!force) {
        const cached = getCachedQuery<TaskRow[]>("tasks:list")
        if (cached) {
          setTasks(cached.data)
          setLoading(false)
          if (!cached.isStale) return
        }
      }

      const supabase = createClient()
      const { data, error } = await supabase
        .from("tasks")
        .select(TASK_LIST_COLUMNS)
        .order("due_date", { ascending: true })
        .limit(500)
      if (error) {
        setFetchError(error.message)
        return
      }
      if (data) {
        const mapped = data.map(mapDbTask)
        setTasks(mapped)
        if (user?.id) {
          setCachedQuery("tasks:list", mapped, user.id)
        }
      }
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : "Failed to load tasks")
    } finally {
      setLoading(false)
    }
  }, [])

  const fetchLinkOptions = React.useCallback(async () => {
    if (people.length > 0 && owners.length > 0) return
    const supabase = createClient()
    const [studentsRes, leadsRes, profilesRes] = await Promise.all([
      supabase
        .from("students")
        .select("id, first_name, last_name")
        .order("created_at", { ascending: false })
        .limit(300),
      supabase
        .from("leads")
        .select("id, full_name")
        .order("created_at", { ascending: false })
        .limit(300),
      supabase
        .from("profiles")
        .select("id, full_name, role")
        .in("role", ["Super Admin", "Admin"])
        .order("full_name", { ascending: true }),
    ])

    const opts: PersonOption[] = []
    if (studentsRes.data) {
      for (const s of studentsRes.data) {
        const name = `${s.first_name || ""} ${s.last_name || ""}`.trim() || "Student"
        opts.push({ value: `student:${s.id}`, label: `Student: ${name}`, kind: "student", id: s.id, name })
      }
    }
    if (leadsRes.data) {
      for (const l of leadsRes.data) {
        const name = l.full_name || "Lead"
        opts.push({ value: `lead:${l.id}`, label: `Lead: ${name}`, kind: "lead", id: l.id, name })
      }
    }
    setPeople(opts)

    if (profilesRes.data) {
      setOwners(profilesRes.data.map((p) => ({ id: p.id, name: p.full_name || "Owner" })))
    }
  }, [people.length, owners.length])

  React.useEffect(() => {
    fetchTasks()
    const supabase = createClient()
    const refresh = () => {
      invalidateCachePrefix("tasks:")
      invalidateCachePrefix("today:")
      fetchTasks(true)
    }
    const channel = supabase
      .channel("tasks-live-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, refresh)
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchTasks])

  React.useEffect(() => {
    setPage(1)
  }, [viewTab, debouncedSearch, priorityFilter, staffFilter, categoryFilter, sort])

  const todayKey = toIstDateKey(new Date())
  const nowMs = Date.now()

  const counts = React.useMemo(() => {
    let overdue = 0
    let today = 0
    let upcoming = 0
    let completed = 0
    for (const t of tasks) {
      if (t.status === "Completed") {
        completed += 1
        continue
      }
      const dueMs = new Date(t.dueDate).getTime()
      const dKey = toIstDateKey(t.dueDate)
      if (dueMs < nowMs) overdue += 1
      if (dKey === todayKey) today += 1
      if (dKey > todayKey) upcoming += 1
    }
    return { overdue, today, upcoming, completed, all: tasks.length }
  }, [tasks, todayKey, nowMs])

  const hasActiveFilters =
    search !== "" ||
    priorityFilter !== "ALL" ||
    staffFilter !== "ALL" ||
    categoryFilter !== "ALL"

  const clearFilters = () => {
    setSearch("")
    setDebouncedSearch("")
    setPriorityFilter("ALL")
    setStaffFilter("ALL")
    setCategoryFilter("ALL")
  }

  const filteredTasks = React.useMemo(() => {
    const q = debouncedSearch.toLowerCase().trim()
    const list = tasks.filter((t) => {
      const isCompleted = t.status === "Completed"
      const dueMs = new Date(t.dueDate).getTime()
      const dKey = toIstDateKey(t.dueDate)

      if (viewTab === "overdue" && (isCompleted || dueMs >= nowMs)) return false
      if (viewTab === "today" && (isCompleted || dKey !== todayKey)) return false
      if (viewTab === "upcoming" && (isCompleted || dKey <= todayKey)) return false
      if (viewTab === "completed" && !isCompleted) return false

      const matchSearch =
        !q || t.title.toLowerCase().includes(q) || t.entityName.toLowerCase().includes(q)
      const matchPriority = priorityFilter === "ALL" || t.priority === priorityFilter
      const matchStaff = staffFilter === "ALL" || t.assignedStaff === staffFilter
      const matchCategory =
        categoryFilter === "ALL" ||
        (categoryFilter === "ALL_FOLLOWUPS"
          ? FOLLOWUP_CATEGORIES.has(t.category)
          : t.category === categoryFilter)

      return matchSearch && matchPriority && matchStaff && matchCategory
    })

    const mult = sort.direction === "asc" ? 1 : -1
    return [...list].sort((a, b) => {
      switch (sort.key) {
        case "title":
          return a.title.localeCompare(b.title) * mult
        case "entityName":
          return a.entityName.localeCompare(b.entityName) * mult
        case "category":
          return a.category.localeCompare(b.category) * mult
        case "assignedStaff":
          return a.assignedStaff.localeCompare(b.assignedStaff) * mult
        case "priority":
          return ((TASK_PRIORITY_RANK[a.priority] || 0) - (TASK_PRIORITY_RANK[b.priority] || 0)) * mult
        case "dueDate":
        default:
          return (new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()) * mult
      }
    })
  }, [tasks, viewTab, debouncedSearch, priorityFilter, staffFilter, categoryFilter, sort, todayKey, nowMs])

  const pagedTasks = React.useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filteredTasks.slice(start, start + PAGE_SIZE)
  }, [filteredTasks, page])

  const handleToggleTask = async (taskId: string) => {
    const target = tasks.find((t) => t.id === taskId)
    if (!target) return
    const nextCompleted = target.status !== "Completed"
    const previousStatus = target.status
    const nextUiStatus: CRMTask["status"] = nextCompleted
      ? "Completed"
      : new Date(target.dueDate).getTime() < Date.now()
      ? "Overdue"
      : "Pending"

    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: nextUiStatus } : t)))

    const supabase = createClient()
    const { error } = await supabase
      .from("tasks")
      .update({
        status: nextCompleted ? "completed" : "pending",
        updated_at: new Date().toISOString(),
      })
      .eq("id", taskId)

    if (error) {
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: previousStatus } : t)))
      pwToast.error("Failed to update task", error.message)
      return
    }
    invalidateCachePrefix("tasks:")
    invalidateCachePrefix("today:")
    pwToast.success(nextCompleted ? "Task completed" : "Task reopened")
  }

  const handleDeleteTask = async (id: string, title: string) => {
    if (!window.confirm(`Delete task "${title}"?`)) return
    const supabase = createClient()
    const { error } = await supabase.from("tasks").delete().eq("id", id)
    if (error) {
      pwToast.error("Failed to delete task", error.message)
      return
    }
    invalidateCachePrefix("tasks:")
    invalidateCachePrefix("today:")
    setTasks((prev) => prev.filter((t) => t.id !== id))
    pwToast.success(`Task "${title}" deleted`)
  }

  const openCreateModal = () => {
    void fetchLinkOptions()
    setFormState(getEmptyForm(owners[0]?.id || ""))
    setTaskErrors({})
    setTaskDirty(false)
    setModalOpen(true)
  }

  const openEditModal = (t: TaskRow) => {
    void fetchLinkOptions()
    setFormState({
      id: t.id,
      title: t.title,
      dueDate: toIstDateKey(t.dueDate) || toIstDateKey(new Date()),
      dueTimeVal: toIstTime24(t.dueDate) || "11:30",
      category: t.category,
      assignedToId: t.assignedToId || owners[0]?.id || "",
      linkedPerson: t.linkedPersonValue || "",
      priority: t.priority,
      description: t.description || "",
    })
    setTaskErrors({})
    setTaskDirty(false)
    setModalOpen(true)
  }

  const updateField = <K extends keyof TaskFormState>(key: K, value: TaskFormState[K]) => {
    setFormState((prev) => ({ ...prev, [key]: value }))
    setTaskDirty(true)
    if (taskErrors[key]) {
      setTaskErrors((prev) => {
        const next = { ...prev }
        delete next[key]
        return next
      })
    }
  }

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!formState.title.trim()) nextErrors.title = "Task title is required."
    if (!formState.dueDate) nextErrors.dueDate = "Due date is required."
    if (!formState.dueTimeVal) nextErrors.dueTimeVal = "Due time is required."

    const dueIso = combineIstDateTimeToIso(formState.dueDate, formState.dueTimeVal)
    if (formState.dueDate && formState.dueTimeVal && !dueIso) {
      nextErrors.dueDate = "Invalid date or time selected."
    }

    if (Object.keys(nextErrors).length > 0 || !dueIso) {
      setTaskErrors(nextErrors)
      return
    }

    setTaskErrors({})
    setSavingTask(true)
    const selectedPerson = people.find((p) => p.value === formState.linkedPerson)
    const assignedToId = formState.assignedToId || owners[0]?.id || null
    const categoryDb = CATEGORY_UI_TO_DB[formState.category] || "follow_up"
    const priorityDb = String(formState.priority || "Medium").toLowerCase()

    const payload: Record<string, unknown> = {
      title: formState.title.trim(),
      description:
        formState.description.trim() ||
        (selectedPerson ? `Related to ${selectedPerson.name}` : ""),
      category: categoryDb,
      priority: priorityDb,
      due_date: dueIso,
      assigned_to: assignedToId,
      student_id: selectedPerson?.kind === "student" ? selectedPerson.id : null,
      lead_id: selectedPerson?.kind === "lead" ? selectedPerson.id : null,
      updated_at: new Date().toISOString(),
    }

    try {
      const supabase = createClient()
      if (formState.id) {
        const { data, error } = await supabase
          .from("tasks")
          .update(payload)
          .eq("id", formState.id)
          .select("*, profiles(full_name), students(first_name, last_name), leads(full_name)")
          .single()

        if (error || !data) {
          pwToast.error("Failed to update task", error?.message)
          return
        }
        setTasks((prev) => prev.map((t) => (t.id === formState.id ? mapDbTask(data) : t)))
        invalidateCachePrefix("tasks:")
        invalidateCachePrefix("today:")
        pwToast.success("Task updated")
      } else {
        const { data, error } = await supabase
          .from("tasks")
          .insert([{ ...payload, status: "pending" }])
          .select(TASK_LIST_COLUMNS)
          .single()

        if (error || !data) {
          pwToast.error("Failed to create task", error?.message)
          return
        }
        setTasks((prev) => [mapDbTask(data), ...prev])
        invalidateCachePrefix("tasks:")
        invalidateCachePrefix("today:")
        void triggerRemotePush({
          title: "New Task Added",
          body: String(payload.title || "Follow-up scheduled"),
          url: "/tasks",
          tag: `task-${data.id || Date.now()}`,
        })
        pwToast.success("Task scheduled")
      }
      setTaskDirty(false)
      setModalOpen(false)
    } finally {
      setSavingTask(false)
    }
  }

  const handleExportCSV = () => {
    const headers = ["Title", "Target", "Category", "Assigned To", "Priority", "Due Date (IST)", "Status"]
    const rows = filteredTasks.map((t) => [
      `"${t.title}"`,
      `"${t.entityName}"`,
      `"${t.category}"`,
      `"${t.assignedStaff}"`,
      t.priority,
      `${formatIstDate(t.dueDate)} ${formatIstTime(t.dueDate)}`,
      t.status,
    ])
    const csvContent =
      "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const link = document.createElement("a")
    link.setAttribute("href", encodeURI(csvContent))
    link.setAttribute("download", `pathway_tasks_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    pwToast.success(`Exported ${filteredTasks.length} tasks`)
  }

  const tabItems: { value: TimeView; label: string; count: number }[] = [
    { value: "overdue", label: "Overdue", count: counts.overdue },
    { value: "today", label: "Today", count: counts.today },
    { value: "upcoming", label: "Upcoming", count: counts.upcoming },
    { value: "all", label: "All", count: counts.all },
    { value: "completed", label: "Completed", count: counts.completed },
  ]

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)]">
            {defaultCategory ? "Follow-ups & Reminders" : "Tasks & Follow-ups"}
          </h1>
          <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-0.5">
            Track overdue items, today&apos;s outreach, and upcoming counselling deadlines.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <PwButton type="button" variant="secondary" size="sm" onClick={handleExportCSV}>
            <Download className="h-4 w-4" /> Export CSV
          </PwButton>
          <PwButton type="button" variant="primary" size="sm" onClick={openCreateModal}>
            <Plus className="h-4 w-4" /> New Task
          </PwButton>
        </div>
      </div>

      {/* Stat Cards */}
      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <PwStatCardSkeleton />
          <PwStatCardSkeleton />
          <PwStatCardSkeleton />
          <PwStatCardSkeleton />
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <PwStatCard
            title="Overdue"
            value={counts.overdue}
            subtitle={counts.overdue > 0 ? "Needs immediate outreach" : "All caught up"}
            icon={AlertTriangle}
            variant={counts.overdue > 0 ? "orange" : "default"}
          />
          <PwStatCard
            title="Due Today"
            value={counts.today}
            subtitle="India time (IST)"
            icon={Clock}
          />
          <PwStatCard
            title="Upcoming"
            value={counts.upcoming}
            subtitle="Scheduled ahead"
            icon={Calendar}
          />
          <PwStatCard
            title="Completed"
            value={counts.completed}
            subtitle="Resolved tasks"
            icon={CheckCircle2}
          />
        </div>
      )}

      {/* Time View Tabs + Filters */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="overflow-x-auto pb-1">
            <PwTabs
              ariaLabel="Task views"
              items={tabItems}
              value={viewTab}
              onValueChange={(v) => setViewTab(v)}
            />
          </div>
          {counts.overdue > 0 && viewTab !== "overdue" && (
            <PwButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setViewTab("overdue")}
            >
              <AlertTriangle className="h-3.5 w-3.5 text-[var(--pw-danger)]" />
              Review {counts.overdue} overdue
            </PwButton>
          )}
        </div>

        <div className="glass-panel p-4">
          <div className="relative z-[3] flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
            <div className="flex-1 min-w-0">
              <PwInput
                aria-label="Search tasks"
                placeholder="Search tasks by title, lead, or student..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
              <div className="w-full sm:w-36">
                <PwSelect
                  aria-label="Filter by priority"
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                >
                  <option value="ALL">All Priorities</option>
                  <option value="Urgent">Urgent</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </PwSelect>
              </div>

              <div className="w-full sm:w-44">
                <PwSelect
                  aria-label="Filter by category"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="ALL">All Categories</option>
                  <option value="ALL_FOLLOWUPS">All Follow-ups</option>
                  {TASK_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </PwSelect>
              </div>

              <div className="w-full sm:w-36">
                <PwSelect
                  aria-label="Filter by assignee"
                  value={staffFilter}
                  onChange={(e) => setStaffFilter(e.target.value)}
                >
                  <option value="ALL">All Owners</option>
                  {owners.map((o) => (
                    <option key={o.id} value={o.name}>
                      {o.name}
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
      </div>

      {/* Main Content */}
      {loading ? (
        <PwTableSkeleton rows={7} columns={6} />
      ) : fetchError ? (
        <PwErrorState
          title="Could not load tasks"
          message={fetchError}
          onRetry={fetchTasks}
        />
      ) : tasks.length === 0 ? (
        <PwEmptyState
          icon={CheckSquare}
          title="No tasks yet"
          description="Create your first follow-up reminder or task."
          actionLabel="New Task"
          onAction={openCreateModal}
        />
      ) : filteredTasks.length === 0 ? (
        <PwEmptyState
          icon={Search}
          title={`No tasks in ${viewTab === "all" ? "your filter results" : `${viewTab} view`}`}
          description="Switch views or clear active filters to view remaining tasks."
          actionLabel={hasActiveFilters ? "Clear filters" : "View All Tasks"}
          onAction={() => {
            clearFilters()
            setViewTab("all")
          }}
        />
      ) : (
        <div className="gymos-table overflow-hidden">
          <div className="relative z-[3]">
          {/* Mobile Card List (< 768px) */}
          <div className="md:hidden divide-y divide-[#8F8270]/15">
            {pagedTasks.map((t) => {
              const isCompleted = t.status === "Completed"
              const isOverdue = t.status === "Overdue"
              return (
                <div key={t.id} className="p-3.5 space-y-2.5">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => handleToggleTask(t.id)}
                      aria-label={isCompleted ? `Reopen ${t.title}` : `Complete ${t.title}`}
                      className={`mt-0.5 h-6 w-6 rounded-[7px] border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        isCompleted
                          ? "bg-[#E99445] border-[#E99445] text-white"
                          : "border-[#8F8270]/45 bg-white/70"
                      }`}
                    >
                      {isCompleted && <CheckCircle2 className="h-4 w-4" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className={`text-[14px] font-semibold leading-snug break-words ${
                            isCompleted
                              ? "line-through text-[var(--pw-ink-muted)]"
                              : "text-[var(--pw-ink)]"
                          }`}
                        >
                          {t.title}
                        </p>
                        <PwStatusBadge
                          status={t.priority}
                          tone={
                            t.priority === "Urgent"
                              ? "danger"
                              : t.priority === "High"
                              ? "orange"
                              : t.priority === "Low"
                              ? "neutral"
                              : "warning"
                          }
                        />
                      </div>
                      <p className="text-[12px] text-[var(--pw-ink-secondary)] mt-0.5 break-words">
                        {t.entityName} · {t.category}
                      </p>
                      <p
                        className={`text-[11.5px] mt-1 flex items-center gap-1 tabular-nums ${
                          isOverdue
                            ? "text-[var(--pw-danger)] font-semibold"
                            : "text-[var(--pw-ink-muted)]"
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {formatIstDate(t.dueDate)} · {formatIstTime(t.dueDate)}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pl-9">
                    <PwButton
                      type="button"
                      size="sm"
                      variant={isCompleted ? "secondary" : "primary"}
                      onClick={() => handleToggleTask(t.id)}
                      className="h-9 rounded-full"
                    >
                      {isCompleted ? "Reopen" : "Mark Done"}
                    </PwButton>
                    <div className="flex items-center gap-1">
                      <PwButton
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => openEditModal(t)}
                        aria-label={`Edit ${t.title}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </PwButton>
                      <PwButton
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => handleDeleteTask(t.id, t.title)}
                        aria-label={`Delete ${t.title}`}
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
                  <th className="py-3 px-4 w-12 text-[12px] font-semibold text-[var(--pw-ink-muted)]">
                    Done
                  </th>
                  <SortableHead
                    label="Task"
                    active={sort.key === "title"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "title"))}
                  />
                  <SortableHead
                    label="Student / Lead"
                    active={sort.key === "entityName"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "entityName"))}
                  />
                  <SortableHead
                    label="Category"
                    active={sort.key === "category"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "category"))}
                  />
                  <SortableHead
                    label="Assignee"
                    active={sort.key === "assignedStaff"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "assignedStaff"))}
                  />
                  <SortableHead
                    label="Priority"
                    active={sort.key === "priority"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "priority"))}
                  />
                  <SortableHead
                    label="Due (IST)"
                    active={sort.key === "dueDate"}
                    direction={sort.direction}
                    onSort={() => setSort((s) => toggleSort(s, "dueDate"))}
                  />
                  <th className="py-3 px-5 text-right text-[12px] font-semibold text-[var(--pw-ink-muted)]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#8F8270]/15">
                {pagedTasks.map((t) => {
                  const isCompleted = t.status === "Completed"
                  const isOverdue = t.status === "Overdue"
                  return (
                    <tr
                      key={t.id}
                      className="hover:bg-white/45 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleTask(t.id)}
                          aria-label={
                            isCompleted ? `Reopen ${t.title}` : `Complete ${t.title}`
                          }
                          className={`h-5 w-5 rounded-[6px] border flex items-center justify-center transition-colors cursor-pointer ${
                            isCompleted
                              ? "bg-[#E99445] border-[#E99445] text-white"
                              : "border-[#8F8270]/40 hover:border-[#E99445] bg-white/60"
                          }`}
                        >
                          {isCompleted && <CheckCircle2 className="h-3.5 w-3.5" />}
                        </button>
                      </td>
                      <td className="py-3.5 px-3 min-w-[210px]">
                        <p
                          className={`font-semibold ${
                            isCompleted
                              ? "line-through text-[var(--pw-ink-muted)]"
                              : "text-[var(--pw-ink)]"
                          }`}
                        >
                          {t.title}
                        </p>
                        {t.description && (
                          <p className="text-[12px] text-[var(--pw-ink-muted)] truncate max-w-[280px]">
                            {t.description}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-[13px] text-[var(--pw-ink)] whitespace-nowrap">
                        {t.entityName}
                      </td>
                      <td className="py-3.5 px-3 text-[12px] text-[var(--pw-ink-secondary)] whitespace-nowrap">
                        {t.category}
                      </td>
                      <td className="py-3.5 px-3 text-[12px] text-[var(--pw-ink)] whitespace-nowrap">
                        {t.assignedStaff}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <PwStatusBadge
                          status={t.priority}
                          tone={
                            t.priority === "Urgent"
                              ? "danger"
                              : t.priority === "High"
                              ? "orange"
                              : t.priority === "Low"
                              ? "neutral"
                              : "warning"
                          }
                        />
                      </td>
                      <td
                        className={`py-3.5 px-3 text-[12px] whitespace-nowrap ${
                          isOverdue
                            ? "text-[var(--pw-danger)] font-semibold"
                            : "text-[var(--pw-ink-secondary)]"
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {formatIstDate(t.dueDate)} • {formatIstTime(t.dueDate)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <PwButton
                            type="button"
                            size="sm"
                            variant={isCompleted ? "secondary" : "primary"}
                            onClick={() => handleToggleTask(t.id)}
                          >
                            {isCompleted ? "Reopen" : "Complete"}
                          </PwButton>
                          <PwButton
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => openEditModal(t)}
                            title="Edit Task"
                            aria-label={`Edit ${t.title}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </PwButton>
                          <PwButton
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => handleDeleteTask(t.id, t.title)}
                            title="Delete Task"
                            aria-label={`Delete ${t.title}`}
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
            totalItems={filteredTasks.length}
            onPageChange={setPage}
          />
          </div>
        </div>
      )}

      {/* Create / Edit Task Modal */}
      <PwModal
        open={modalOpen}
        onOpenChange={(open) => {
          if (!open && taskDirty && !window.confirm("You have unsaved changes. Discard them?")) return
          setModalOpen(open)
          if (!open) {
            setTaskErrors({})
            setTaskDirty(false)
          }
        }}
        title={formState.id ? "Edit Task" : "New Task / Follow-up"}
        description="Schedule an actionable follow-up or reminder (India Standard Time)."
        size="md"
      >
        <form noValidate onSubmit={handleSaveTask} className="space-y-4">
          <PwInput
            label="Task title *"
            placeholder="e.g. Call student to discuss unconditional offer"
            value={formState.title}
            onChange={(e) => updateField("title", e.target.value)}
            error={taskErrors.title}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="tDueDate"
                className="block text-[13px] font-medium text-[var(--pw-ink)]"
              >
                Due date (India time) *
              </label>
              <DatePicker
                id="tDueDate"
                value={formState.dueDate}
                onChange={(v) => updateField("dueDate", v)}
              />
              {taskErrors.dueDate && (
                <p role="alert" className="text-[12px] font-medium text-[var(--pw-danger)]">
                  {taskErrors.dueDate}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="tDueTime"
                className="block text-[13px] font-medium text-[var(--pw-ink)]"
              >
                Due time (India time) *
              </label>
              <TimePicker
                id="tDueTime"
                value={formState.dueTimeVal}
                onChange={(v) => updateField("dueTimeVal", v)}
              />
              {taskErrors.dueTimeVal && (
                <p role="alert" className="text-[12px] font-medium text-[var(--pw-danger)]">
                  {taskErrors.dueTimeVal}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PwSelect
              label="Category"
              value={formState.category}
              onChange={(e) => updateField("category", e.target.value)}
            >
              {TASK_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </PwSelect>

            <PwSelect
              label="Assigned to"
              value={formState.assignedToId}
              onChange={(e) => updateField("assignedToId", e.target.value)}
            >
              {owners.length === 0 ? (
                <option value="">Owner</option>
              ) : (
                owners.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))
              )}
            </PwSelect>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PwSelect
              label="Linked student / lead"
              value={formState.linkedPerson}
              onChange={(e) => updateField("linkedPerson", e.target.value)}
            >
              <option value="">None (General task)</option>
              {people.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </PwSelect>

            <PwSelect
              label="Priority"
              value={formState.priority}
              onChange={(e) => updateField("priority", e.target.value as CRMTask["priority"])}
            >
              <option value="High">High</option>
              <option value="Urgent">Urgent</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </PwSelect>
          </div>

          <PwTextarea
            label="Notes"
            rows={3}
            value={formState.description}
            onChange={(e) => updateField("description", e.target.value)}
            placeholder="Optional instructions or follow-up notes..."
          />

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-[var(--pw-border)]">
            <PwButton
              type="button"
              variant="secondary"
              onClick={() => {
                if (taskDirty && !window.confirm("You have unsaved changes. Discard them?")) return
                setTaskDirty(false)
                setModalOpen(false)
              }}
            >
              Cancel
            </PwButton>
            <PwButton type="submit" variant="primary" loading={savingTask}>
              {formState.id ? "Save Changes" : "Save Task"}
            </PwButton>
          </div>
        </form>
      </PwModal>
    </div>
  )
}
