"use client"

import * as React from "react"
import { NativeSelect } from "@/components/ui/select"
import {
  CheckSquare,
  Search,
  Plus,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Download,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PriorityBadge } from "@/components/ui/status-badge"
import { EmptyState } from "@/components/ui/empty-state"
import {
  ClearFiltersButton,
  ListPagination,
  SortableHead,
  SortState,
  toggleSort,
} from "@/components/ui/data-table-controls"
import type { CRMTask } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import { toast } from "sonner"
import { Modal } from "@/components/ui/modal"
import { DatePicker } from "@/components/ui/date-picker"
import { TimePicker } from "@/components/ui/time-picker"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/input"
import { combineIstDateTimeToIso, formatIstDate, formatIstTime, toIstDateKey } from "@/lib/date-time"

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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapDbTask(row: any): CRMTask {
  const due = row.due_date ? new Date(row.due_date) : new Date()
  const isOverdue = row.status !== "completed" && due.getTime() < Date.now()
  const studentName = row.students
    ? `${row.students.first_name || ""} ${row.students.last_name || ""}`.trim()
    : ""
  const entityName = studentName || row.leads?.full_name || "General"

  return {
    id: row.id,
    title: row.title,
    description: row.description || "",
    assignedStaff: row.profiles?.full_name || "Owner",
    entityType: row.student_id ? "Student" : "Lead",
    entityId: row.student_id || row.lead_id || "",
    entityName,
    dueDate: row.due_date || new Date().toISOString(),
    dueTime: due.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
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

type TaskSortKey = "title" | "entityName" | "category" | "assignedStaff" | "priority" | "dueDate" | "status"
const TASK_PRIORITY_RANK: Record<string, number> = { Urgent: 4, High: 3, Medium: 2, Low: 1 }
const PAGE_SIZE = 15

export function TasksClientView({ defaultCategory }: { defaultCategory?: string }) {
  const [tasks, setTasks] = React.useState<CRMTask[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState("ALL")
  const [priorityFilter, setPriorityFilter] = React.useState("ALL")
  const [staffFilter, setStaffFilter] = React.useState("ALL")
  const [categoryFilter, setCategoryFilter] = React.useState(defaultCategory || "ALL")
  const [sort, setSort] = React.useState<SortState<TaskSortKey>>({
    key: "dueDate",
    direction: "asc",
  })
  const [page, setPage] = React.useState(1)
  const [showAddModal, setShowAddModal] = React.useState(false)
  const [newTask, setNewTask] = React.useState<
    Partial<CRMTask> & { assignedToId?: string; linkedPerson?: string; dueTimeVal?: string }
  >({ dueDate: toIstDateKey(new Date()), dueTimeVal: "11:30" })
  const [taskErrors, setTaskErrors] = React.useState<Record<string, string>>({})
  const [taskDirty, setTaskDirty] = React.useState(false)
  const [savingTask, setSavingTask] = React.useState(false)
  const [people, setPeople] = React.useState<PersonOption[]>([])
  const [owners, setOwners] = React.useState<OwnerOption[]>([])

  const fetchTasks = React.useCallback(async () => {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("tasks")
        .select("*, profiles(full_name), students(first_name, last_name), leads(full_name)")
        .order("due_date", { ascending: true })
      if (error) {
        toast.error("Failed to load tasks: " + error.message)
        return
      }
      if (data) {
        setTasks(data.map(mapDbTask))
      }
    } finally {
      setLoading(false)
    }
  }, [])

  const fetchLinkOptions = React.useCallback(async () => {
    const supabase = createClient()
    const [studentsRes, leadsRes, profilesRes] = await Promise.all([
      supabase.from("students").select("id, first_name, last_name").order("created_at", { ascending: false }),
      supabase.from("leads").select("id, full_name").order("created_at", { ascending: false }),
      supabase.from("profiles").select("id, full_name, role").in("role", ["Super Admin", "Admin"]).order("full_name", { ascending: true }),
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
  }, [])

  React.useEffect(() => {
    fetchTasks()
    fetchLinkOptions()
    const supabase = createClient()
    const channel = supabase
      .channel("tasks-live-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, () => fetchTasks())
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchTasks, fetchLinkOptions])

  React.useEffect(() => {
    setPage(1)
  }, [search, statusFilter, priorityFilter, staffFilter, categoryFilter, sort])

  const hasActiveFilters =
    search !== "" ||
    statusFilter !== "ALL" ||
    priorityFilter !== "ALL" ||
    staffFilter !== "ALL" ||
    categoryFilter !== "ALL"

  const clearFilters = () => {
    setSearch("")
    setStatusFilter("ALL")
    setPriorityFilter("ALL")
    setStaffFilter("ALL")
    setCategoryFilter("ALL")
  }

  const filteredTasks = React.useMemo(() => {
    const q = search.toLowerCase().trim()
    const list = tasks.filter((t) => {
      const matchSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.entityName.toLowerCase().includes(q)

      const matchStatus = statusFilter === "ALL" || t.status === statusFilter
      const matchPriority = priorityFilter === "ALL" || t.priority === priorityFilter
      const matchStaff = staffFilter === "ALL" || t.assignedStaff === staffFilter
      const matchCategory =
        categoryFilter === "ALL" ||
        (categoryFilter === "ALL_FOLLOWUPS"
          ? FOLLOWUP_CATEGORIES.has(t.category)
          : t.category === categoryFilter)

      return matchSearch && matchStatus && matchPriority && matchStaff && matchCategory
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
        case "status":
          return a.status.localeCompare(b.status) * mult
        case "dueDate":
        default:
          return (new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()) * mult
      }
    })
  }, [tasks, search, statusFilter, priorityFilter, staffFilter, categoryFilter, sort])

  const pagedTasks = React.useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filteredTasks.slice(start, start + PAGE_SIZE)
  }, [filteredTasks, page])

  const handleExportCSV = () => {
    const headers = ["Title", "Target", "Category", "Assigned To", "Priority", "Due Date", "Status"]
    const rows = filteredTasks.map((t) => [
      `"${t.title}"`,
      `"${t.entityName}"`,
      `"${t.category}"`,
      `"${t.assignedStaff}"`,
      t.priority,
      t.dueDate,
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
    toast.success(`Exported ${filteredTasks.length} tasks`)
  }

  const overdueCount = tasks.filter((t) => t.status === "Overdue").length
  const pendingCount = tasks.filter((t) => t.status === "Pending" || t.status === "In Progress").length
  const completedCount = tasks.filter((t) => t.status === "Completed").length

  const handleToggleTask = async (taskId: string) => {
    const target = tasks.find((t) => t.id === taskId)
    if (!target) return
    const nextStatus = target.status === "Completed" ? "Pending" : "Completed"
    const supabase = createClient()
    const { error } = await supabase
      .from("tasks")
      .update({ status: nextStatus === "Completed" ? "completed" : "pending" })
      .eq("id", taskId)
    if (error) {
      toast.error("Failed to update task")
      return
    }
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)))
    toast.success(`Task marked as ${nextStatus}`)
  }

  const handleDeleteTask = async (id: string, title: string) => {
    if (!window.confirm(`Are you sure you want to delete task "${title}"?`)) {
      return
    }
    const supabase = createClient()
    const { error } = await supabase.from("tasks").delete().eq("id", id)
    if (error) {
      toast.error("Failed to delete task")
      return
    }
    setTasks((prev) => prev.filter((t) => t.id !== id))
    toast.success(`Task "${title}" deleted`)
  }

  const handleAddTaskSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!newTask.title?.trim()) nextErrors.title = "Task title is required."
    if (!newTask.dueDate) nextErrors.dueDate = "Due date is required."
    if (!newTask.dueTimeVal) nextErrors.dueTime = "Due time is required."

    const dueIso = combineIstDateTimeToIso(
      newTask.dueDate || toIstDateKey(new Date()),
      newTask.dueTimeVal || "11:30"
    )
    if (newTask.dueDate && newTask.dueTimeVal && !dueIso) {
      nextErrors.dueDate = "Invalid date or time selected."
    }

    if (Object.keys(nextErrors).length > 0 || !dueIso) {
      setTaskErrors(nextErrors)
      return
    }

    setTaskErrors({})
    setSavingTask(true)
    const selectedPerson = people.find((p) => p.value === newTask.linkedPerson)
    const assignedToId = newTask.assignedToId || owners[0]?.id || null
    const categoryDb = CATEGORY_UI_TO_DB[String(newTask.category || "Call follow-up")] || "follow_up"
    const priorityDb = String(newTask.priority || "Medium").toLowerCase()

    const payload: Record<string, unknown> = {
      title: newTask.title!.trim(),
      description: newTask.description?.trim() || (selectedPerson ? `Related to ${selectedPerson.name}` : ""),
      category: categoryDb,
      priority: priorityDb,
      due_date: dueIso,
      status: "pending",
    }

    if (assignedToId) payload.assigned_to = assignedToId
    if (selectedPerson?.kind === "student") payload.student_id = selectedPerson.id
    if (selectedPerson?.kind === "lead") payload.lead_id = selectedPerson.id

    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("tasks")
        .insert([payload])
        .select("*, profiles(full_name), students(first_name, last_name), leads(full_name)")
        .single()

      if (error || !data) {
        toast.error(error?.message || "Failed to create task")
        return
      }
      setTasks((prev) => [mapDbTask(data), ...prev])
      setTaskDirty(false)
      setShowAddModal(false)
      setNewTask({ dueDate: toIstDateKey(new Date()), dueTimeVal: "11:30" })
      toast.success("Task scheduled in Supabase")
    } finally {
      setSavingTask(false)
    }
  }

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[var(--ds-text)]">
              {defaultCategory ? "Client Follow-ups & Reminders" : "CRM Tasks & Action Items"}
            </h1>
            <span className="px-2.5 py-0.5 rounded-[4px] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] text-xs font-bold border border-[var(--ds-accent)]">
              {tasks.length} Active Tasks
            </span>
          </div>
          <p className="text-xs md:text-sm text-[var(--ds-text-secondary)] mt-1">
            Follow-up reminders, document requests, application deadlines, and counsellor to-dos.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button type="button" variant="secondary" size="sm" onClick={handleExportCSV}>
            <Download className="h-4 w-4 mr-1.5" /> Export CSV
          </Button>
          <Button type="button" size="sm" onClick={() => setShowAddModal(true)}>
            <Plus className="h-4 w-4 mr-1.5" /> Create Task
          </Button>
        </div>
      </div>

      {/* Metric Summary Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4">
          <p className="text-[11px] text-[var(--ds-text-secondary)] font-semibold">Total Assigned</p>
          <p className="text-2xl font-bold text-[var(--ds-text)] mt-1">{tasks.length}</p>
          <p className="text-[11px] text-[var(--ds-text-secondary)] mt-1">Across team</p>
        </div>

        <div className={`rounded-[8px] border p-4 ${
          overdueCount > 0
            ? "border-[var(--ds-danger)]/40 bg-[var(--ds-danger-subtle)]"
            : "border-[var(--ds-border)] bg-[var(--ds-surface)]"
        }`}>
          <p className="text-[11px] text-[var(--ds-danger)] font-semibold">Overdue</p>
          <p className="text-2xl font-bold text-[var(--ds-danger)] mt-1">{overdueCount}</p>
          <p className="text-[11px] text-[var(--ds-danger)] mt-1">Requires urgent action</p>
        </div>

        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4">
          <p className="text-[11px] text-[var(--ds-text-secondary)] font-semibold">Pending &amp; In-Flight</p>
          <p className="text-2xl font-bold text-[var(--ds-accent)] mt-1">{pendingCount}</p>
          <p className="text-[11px] text-[var(--ds-text-secondary)] mt-1">In progress</p>
        </div>

        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4">
          <p className="text-[11px] text-[var(--ds-text-secondary)] font-semibold">Resolved / Done</p>
          <p className="text-2xl font-bold text-[var(--ds-success)] mt-1">{completedCount}</p>
          <p className="text-[11px] text-[var(--ds-text-secondary)] mt-1">Completed tasks</p>
        </div>
      </div>

      {/* Overdue Alert Banner (if any) */}
      {overdueCount > 0 && (
        <div className="p-4 rounded-[8px] bg-[var(--ds-danger-subtle)] border border-[var(--ds-danger)]/40 flex items-center justify-between gap-4 animate-in fade-in-50">
          <div className="flex items-center gap-3 text-[var(--ds-danger)]">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <div>
              <p className="text-xs md:text-sm font-bold text-[var(--ds-danger)]">
                {overdueCount} Overdue Follow-up Task{overdueCount > 1 ? "s" : ""} Require Immediate Attention
              </p>
              <p className="text-[11px] text-[var(--ds-danger)] mt-0.5">
                Delaying follow-ups reduces student conversion probability. Prioritize overdue outreach first.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setStatusFilter("Overdue")}
            className="text-xs border-[var(--ds-danger)]/40 text-[var(--ds-danger)] hover:bg-[var(--ds-danger-subtle)] rounded-[8px] shrink-0 h-8"
          >
            Show Overdue Only
          </Button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-4">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 w-full sm:min-w-[240px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ds-text-secondary)]" />
            <input
              placeholder="Search tasks by title, lead name or student..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 h-9 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)] text-xs text-[var(--ds-text)] placeholder:text-[var(--ds-text-secondary)] outline-none focus:border-[var(--ds-accent)]"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
            <NativeSelect
              aria-label="Filter tasks by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 sm:w-auto"
            >
              <option value="ALL">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Overdue">Overdue</option>
            </NativeSelect>

            <NativeSelect
              aria-label="Filter tasks by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-9 sm:w-auto"
            >
              <option value="ALL">All Priorities</option>
              <option value="Urgent">Urgent</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </NativeSelect>

            <NativeSelect
              aria-label="Filter tasks by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 sm:w-auto"
            >
              <option value="ALL">All Categories</option>
              <option value="ALL_FOLLOWUPS">All Follow-ups</option>
              {TASK_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </NativeSelect>

            <NativeSelect
              aria-label="Filter tasks by assignee"
              value={staffFilter}
              onChange={(e) => setStaffFilter(e.target.value)}
              className="h-9 sm:w-auto"
            >
              <option value="ALL">All Owners</option>
              {owners.map((o) => (
                <option key={o.id} value={o.name}>{o.name}</option>
              ))}
            </NativeSelect>

            <ClearFiltersButton visible={hasActiveFilters} onClear={clearFilters} />
          </div>
        </div>
      </div>

      {/* Tasks Table */}
      <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-[14px] tabular-nums">
            <thead>
              <tr className="border-b border-[var(--ds-border)] bg-[var(--ds-bg)]">
                <th className="py-3 px-4 w-10 text-[12px] font-semibold text-[var(--ds-text-secondary)]">Done</th>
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
                  label="Due"
                  active={sort.key === "dueDate"}
                  direction={sort.direction}
                  onSort={() => setSort((s) => toggleSort(s, "dueDate"))}
                />
                <th className="py-3 px-4 text-right text-[12px] font-semibold text-[var(--ds-text-secondary)]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ds-border)]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[var(--ds-text-secondary)]">
                    Loading tasks...
                  </td>
                </tr>
              ) : tasks.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-6">
                    <EmptyState
                      icon={CheckSquare}
                      title="No tasks yet"
                      description="Create your first follow-up reminder or task."
                      actionLabel="Create Task"
                      onAction={() => setShowAddModal(true)}
                      className="border-0"
                    />
                  </td>
                </tr>
              ) : filteredTasks.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-6">
                    <EmptyState
                      icon={Search}
                      title="No tasks match your filters"
                      description="Clear your active filters or search query to see tasks."
                      actionLabel="Clear filters"
                      onAction={clearFilters}
                      className="border-0"
                    />
                  </td>
                </tr>
              ) : (
                pagedTasks.map((t) => {
                  const isCompleted = t.status === "Completed"
                  const isOverdue = t.status === "Overdue"
                  return (
                    <tr key={t.id} className="hover:bg-[var(--ds-bg)] transition-colors">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => handleToggleTask(t.id)}
                          aria-label={isCompleted ? `Reopen ${t.title}` : `Mark ${t.title} completed`}
                          className={`h-5 w-5 rounded-[4px] border flex items-center justify-center transition-colors ${
                            isCompleted
                              ? "bg-[var(--ds-success)] border-[var(--ds-success)] text-white"
                              : "border-[var(--ds-border)] hover:border-[var(--ds-accent)] bg-[var(--ds-surface)]"
                          }`}
                        >
                          {isCompleted && <CheckCircle2 className="h-3.5 w-3.5" />}
                        </button>
                      </td>
                      <td className="py-3 px-3 min-w-[200px]">
                        <span className={`font-medium ${isCompleted ? "line-through text-[var(--ds-text-secondary)]" : "text-[var(--ds-text)]"}`}>
                          {t.title}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[12px] text-[var(--ds-text)]">
                        {t.entityName}
                      </td>
                      <td className="py-3 px-3 text-[12px] text-[var(--ds-text-secondary)] whitespace-nowrap">
                        {t.category}
                      </td>
                      <td className="py-3 px-3 text-[12px] text-[var(--ds-text)] whitespace-nowrap">
                        {t.assignedStaff}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <PriorityBadge priority={t.priority} />
                      </td>
                      <td className={`py-3 px-3 text-[12px] whitespace-nowrap ${isOverdue ? "text-[var(--ds-danger)] font-semibold" : "text-[var(--ds-text-secondary)]"}`}>
                        <div className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {formatIstDate(t.dueDate)} • {formatIstTime(t.dueDate)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <Button type="button" size="sm" variant="outline" onClick={() => handleToggleTask(t.id)}>
                            {isCompleted ? "Reopen" : "Done"}
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => handleDeleteTask(t.id, t.title)}
                            className="h-8 w-8 text-[var(--ds-text-secondary)] hover:text-[var(--ds-danger)] hover:bg-[var(--ds-danger-subtle)]"
                            title="Delete Task"
                            aria-label={`Delete ${t.title}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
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

      <Modal
        open={showAddModal}
        onOpenChange={(open) => {
          setShowAddModal(open)
          if (!open) {
            setTaskErrors({})
            setTaskDirty(false)
          }
        }}
        title="New Task / Follow-up"
        description="Assign an actionable follow-up or reminder (India Standard Time)."
        dirty={taskDirty}
        className="max-w-lg"
      >
        <form noValidate onSubmit={handleAddTaskSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="tTitle">Task title *</Label>
            <Input
              id="tTitle"
              placeholder="e.g. Call student to discuss unconditional offer"
              value={newTask.title || ""}
              onChange={(e) => {
                setNewTask({ ...newTask, title: e.target.value })
                setTaskDirty(true)
                setTaskErrors((prev) => {
                  const next = { ...prev }
                  delete next.title
                  return next
                })
              }}
            />
            {taskErrors.title && (
              <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                {taskErrors.title}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="tDueDate">Due date (India time) *</Label>
              <DatePicker
                id="tDueDate"
                value={newTask.dueDate || ""}
                onChange={(v) => {
                  setNewTask({ ...newTask, dueDate: v })
                  setTaskDirty(true)
                  setTaskErrors((prev) => {
                    const next = { ...prev }
                    delete next.dueDate
                    return next
                  })
                }}
              />
              {taskErrors.dueDate && (
                <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                  {taskErrors.dueDate}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tDueTime">Due time (India time) *</Label>
              <TimePicker
                id="tDueTime"
                value={newTask.dueTimeVal || "11:30"}
                onChange={(v) => {
                  setNewTask({ ...newTask, dueTimeVal: v })
                  setTaskDirty(true)
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="tCat">Category</Label>
              <NativeSelect
                id="tCat"
                value={newTask.category || "Call follow-up"}
                onChange={(e) => {
                  setNewTask({ ...newTask, category: e.target.value as CRMTask["category"] })
                  setTaskDirty(true)
                }}
              >
                {TASK_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tStaff">Assigned to</Label>
              <NativeSelect
                id="tStaff"
                value={newTask.assignedToId || owners[0]?.id || ""}
                onChange={(e) => {
                  setNewTask({ ...newTask, assignedToId: e.target.value })
                  setTaskDirty(true)
                }}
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
              </NativeSelect>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="tEntity">Linked student / lead</Label>
              <NativeSelect
                id="tEntity"
                value={newTask.linkedPerson || ""}
                onChange={(e) => {
                  setNewTask({ ...newTask, linkedPerson: e.target.value })
                  setTaskDirty(true)
                }}
              >
                <option value="">None (General task)</option>
                {people.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tPriority">Priority</Label>
              <NativeSelect
                id="tPriority"
                value={newTask.priority || "Medium"}
                onChange={(e) => {
                  setNewTask({ ...newTask, priority: e.target.value as CRMTask["priority"] })
                  setTaskDirty(true)
                }}
              >
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </NativeSelect>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tNotes">Notes</Label>
            <Textarea
              id="tNotes"
              rows={3}
              value={newTask.description || ""}
              onChange={(e) => {
                setNewTask({ ...newTask, description: e.target.value })
                setTaskDirty(true)
              }}
              placeholder="Optional instructions or follow-up notes..."
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (taskDirty && !window.confirm("You have unsaved changes. Discard them?")) return
                setTaskDirty(false)
                setShowAddModal(false)
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={savingTask}>
              {savingTask ? "Saving..." : "Save Task"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
