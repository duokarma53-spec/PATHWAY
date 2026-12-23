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
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PriorityBadge } from "@/components/ui/status-badge"
import type { CRMTask } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import { toast } from "sonner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"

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

export function TasksClientView({ defaultCategory }: { defaultCategory?: string }) {
  const [tasks, setTasks] = React.useState<CRMTask[]>([])
  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState("ALL")
  const [priorityFilter, setPriorityFilter] = React.useState("ALL")
  const [staffFilter, setStaffFilter] = React.useState("ALL")
  const [categoryFilter, setCategoryFilter] = React.useState(defaultCategory || "ALL")
  const [showAddModal, setShowAddModal] = React.useState(false)
  const [newTask, setNewTask] = React.useState<Partial<CRMTask> & { assignedToId?: string; linkedPerson?: string }>({})
  const [people, setPeople] = React.useState<PersonOption[]>([])
  const [owners, setOwners] = React.useState<OwnerOption[]>([])

  const fetchTasks = React.useCallback(async () => {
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

  const filteredTasks = React.useMemo(() => {
    return tasks.filter((t) => {
      const matchSearch =
        search === "" ||
        t.title.toLowerCase().includes(search.toLowerCase()) ||
        t.entityName.toLowerCase().includes(search.toLowerCase())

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
  }, [tasks, search, statusFilter, priorityFilter, staffFilter, categoryFilter])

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
    if (!newTask.title?.trim()) {
      toast.error("Task title is required")
      return
    }
    if (!newTask.dueDate) {
      toast.error("Please select a due date and time")
      return
    }

    const parsedDue = new Date(newTask.dueDate)
    if (Number.isNaN(parsedDue.getTime())) {
      toast.error("Invalid due date selected")
      return
    }

    const selectedPerson = people.find((p) => p.value === newTask.linkedPerson)
    const assignedToId = newTask.assignedToId || owners[0]?.id || null
    const categoryDb = CATEGORY_UI_TO_DB[String(newTask.category || "Call follow-up")] || "follow_up"
    const priorityDb = String(newTask.priority || "Medium").toLowerCase()

    const payload: Record<string, unknown> = {
      title: newTask.title.trim(),
      description: newTask.description?.trim() || (selectedPerson ? `Related to ${selectedPerson.name}` : ""),
      category: categoryDb,
      priority: priorityDb,
      due_date: parsedDue.toISOString(),
      status: "pending",
    }

    if (assignedToId) payload.assigned_to = assignedToId
    if (selectedPerson?.kind === "student") payload.student_id = selectedPerson.id
    if (selectedPerson?.kind === "lead") payload.lead_id = selectedPerson.id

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
    setShowAddModal(false)
    setNewTask({})
    toast.success("Task scheduled in Supabase")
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

        <Button
          onClick={() => setShowAddModal(true)}
          className="bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white font-semibold rounded-[8px] text-xs flex items-center gap-1.5 h-9 px-4"
        >
          <Plus className="h-4 w-4" /> Create Task
        </Button>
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
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 w-full sm:w-auto truncate rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] font-medium outline-none cursor-pointer"
            >
              <option value="ALL" className="bg-[var(--ds-bg)]">All Statuses</option>
              <option value="Pending" className="bg-[var(--ds-bg)]">Pending</option>
              <option value="In Progress" className="bg-[var(--ds-bg)]">In Progress</option>
              <option value="Completed" className="bg-[var(--ds-bg)]">Completed</option>
              <option value="Overdue" className="bg-[var(--ds-bg)]">Overdue</option>
            </NativeSelect>

            <NativeSelect
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-9 w-full sm:w-auto truncate rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] font-medium outline-none cursor-pointer"
            >
              <option value="ALL" className="bg-[var(--ds-bg)]">All Priorities</option>
              <option value="Urgent" className="bg-[var(--ds-bg)]">Urgent</option>
              <option value="High" className="bg-[var(--ds-bg)]">High</option>
              <option value="Medium" className="bg-[var(--ds-bg)]">Medium</option>
              <option value="Low" className="bg-[var(--ds-bg)]">Low</option>
            </NativeSelect>

            <NativeSelect
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 w-full sm:w-auto truncate rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] font-medium outline-none cursor-pointer"
            >
              <option value="ALL" className="bg-[var(--ds-bg)]">All Categories</option>
              <option value="ALL_FOLLOWUPS" className="bg-[var(--ds-bg)]">All Follow-ups</option>
              {TASK_CATEGORIES.map((c) => (
                <option key={c} value={c} className="bg-[var(--ds-bg)]">{c}</option>
              ))}
            </NativeSelect>

            <NativeSelect
              value={staffFilter}
              onChange={(e) => setStaffFilter(e.target.value)}
              className="h-9 w-full sm:w-auto truncate rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] font-medium outline-none cursor-pointer"
            >
              <option value="ALL" className="bg-[var(--ds-bg)]">All Owners</option>
              {owners.map((o) => (
                <option key={o.id} value={o.name} className="bg-[var(--ds-bg)]">{o.name}</option>
              ))}
            </NativeSelect>

            {(search || statusFilter !== "ALL" || priorityFilter !== "ALL" || staffFilter !== "ALL" || categoryFilter !== (defaultCategory || "ALL")) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("")
                  setStatusFilter("ALL")
                  setPriorityFilter("ALL")
                  setStaffFilter("ALL")
                  setCategoryFilter(defaultCategory || "ALL")
                }}
                className="col-span-2 sm:col-span-1 h-9 text-xs text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] rounded-[8px] hover:bg-[var(--ds-bg)]"
              >
                Reset
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Task Cards List */}
      <div className="space-y-3">
        {filteredTasks.length === 0 ? (
          <div className="rounded-[8px] border border-dashed border-[var(--ds-border)] bg-[var(--ds-surface)] p-12 text-center text-[var(--ds-text-secondary)]">
            <CheckCircle2 className="h-10 w-10 mx-auto opacity-30 text-[var(--ds-success)] mb-2" />
            <p className="text-sm font-bold text-[var(--ds-text)]">No tasks found matching your filter criteria.</p>
            <p className="text-xs text-[var(--ds-text-secondary)] mt-1">Try clearing filters or search terms.</p>
          </div>
        ) : (
          filteredTasks.map((t) => {
            const isCompleted = t.status === "Completed"
            const isOverdue = t.status === "Overdue"

            return (
              <div
                key={t.id}
                className={`rounded-[8px] border transition-all duration-200 p-4.5 ${
                  isOverdue
                    ? "border-[var(--ds-danger)]/40 bg-[var(--ds-danger-subtle)] hover:border-[var(--ds-danger)]/40"
                    : isCompleted
                    ? "border-[var(--ds-border)] bg-[var(--ds-surface)] opacity-70"
                    : "border-[var(--ds-border)] bg-[var(--ds-surface)] hover:border-[var(--ds-accent)] hover:bg-[var(--ds-bg)]"
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  {/* Left: Checkbox & Task details */}
                  <div className="flex items-start gap-3.5 flex-1 min-w-0">
                    <button
                      onClick={() => handleToggleTask(t.id)}
                      className={`h-5 w-5 rounded-[4px] border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                        isCompleted
                          ? "bg-emerald-500 border-emerald-500 text-white"
                          : "border-[var(--ds-border)] hover:border-orange-400 bg-[var(--ds-bg)]"
                      }`}
                    >
                      {isCompleted && <CheckCircle2 className="h-4 w-4" />}
                    </button>

                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-sm font-bold truncate ${
                            isCompleted ? "line-through text-[var(--ds-text-secondary)]" : "text-[var(--ds-text)]"
                          }`}
                        >
                          {t.title}
                        </span>
                        <PriorityBadge priority={t.priority} />
                        <span className="text-[10px] px-2 py-0.5 rounded-[4px] bg-[var(--ds-bg)] text-[var(--ds-text-secondary)] border border-[var(--ds-border)] font-medium">
                          {t.category}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--ds-text-secondary)]">
                        <span>
                          Target: <strong className="text-[var(--ds-text)]">{t.entityName}</strong> ({t.entityType})
                        </span>
                        <span>•</span>
                        <span>Assigned to: <strong className="text-[var(--ds-text)]">{t.assignedStaff}</strong></span>
                        {t.notes && (
                          <>
                            <span>•</span>
                            <span className="italic text-[var(--ds-accent)]/90 truncate max-w-xs">&ldquo;{t.notes}&rdquo;</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Due Date & Action */}
                  <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                    <div className="text-right">
                      <div
                        className={`text-xs font-semibold flex items-center gap-1 ${
                          isOverdue ? "text-[var(--ds-danger)] font-bold" : "text-[var(--ds-text-secondary)]"
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5" />
                        {new Date(t.dueDate).toLocaleDateString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </div>
                      {isOverdue && (
                        <span className="text-[10px] font-bold tracking-wider text-[var(--ds-danger)]">
                          OVERDUE
                        </span>
                      )}
                    </div>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleToggleTask(t.id)}
                      className="h-8 text-xs rounded-[8px] border-[var(--ds-border)] bg-[var(--ds-bg)] hover:bg-[var(--ds-accent-subtle)] text-[var(--ds-text)]"
                    >
                      {isCompleted ? "Reopen" : "Done"}
                    </Button>

                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteTask(t.id, t.title)}
                      className="h-8 w-8 p-0 text-[var(--ds-text-secondary)] hover:text-[var(--ds-danger)] hover:bg-[var(--ds-danger-subtle)] rounded-[8px] transition-colors"
                      title="Delete Task"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Add Task Modal */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="max-w-md bg-[var(--ds-surface)] border border-[var(--ds-border)] text-[var(--ds-text)] rounded-[8px]">
          <form onSubmit={handleAddTaskSubmit}>
            <DialogHeader>
              <DialogTitle className="text-[var(--ds-text)] flex items-center gap-2 text-base font-bold">
                <CheckSquare className="h-5 w-5 text-[var(--ds-accent)]" /> Schedule Follow-up / Task
              </DialogTitle>
              <DialogDescription className="text-xs text-[var(--ds-text-secondary)]">
                Assign actionable task to counsellor with reminder deadline.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3.5 py-4 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="tTitle" className="text-xs font-semibold text-[var(--ds-text-secondary)]">Task Title *</Label>
                <Input
                  id="tTitle"
                  required
                  placeholder="e.g. Call student to discuss unconditional offer"
                  value={newTask.title || ""}
                  onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                  className="bg-[var(--ds-bg)] border-[var(--ds-border)] text-xs text-[var(--ds-text)] rounded-[8px] h-9"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="tDueDate" className="text-xs font-semibold text-[var(--ds-text-secondary)]">Due Date &amp; Time *</Label>
                <Input
                  id="tDueDate"
                  type="datetime-local"
                  required
                  value={newTask.dueDate || ""}
                  onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                  className="tabular-nums bg-[var(--ds-bg)] border-[var(--ds-border)] text-xs text-[var(--ds-text)] rounded-[8px] h-9"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="tCat" className="text-xs font-semibold text-[var(--ds-text-secondary)]">Category</Label>
                  <NativeSelect
                    id="tCat"
                    className="w-full h-9 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] outline-none cursor-pointer"
                    value={newTask.category || "Call follow-up"}
                    onChange={(e) => setNewTask({ ...newTask, category: e.target.value as CRMTask["category"] })}
                  >
                    {TASK_CATEGORIES.map((c) => (
                      <option key={c} value={c} className="bg-[var(--ds-bg)]">
                        {c}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tStaff" className="text-xs font-semibold text-[var(--ds-text-secondary)]">Assigned To</Label>
                  <NativeSelect
                    id="tStaff"
                    className="w-full h-9 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] outline-none cursor-pointer"
                    value={newTask.assignedToId || owners[0]?.id || ""}
                    onChange={(e) => setNewTask({ ...newTask, assignedToId: e.target.value })}
                  >
                    {owners.length === 0 ? (
                      <option value="" className="bg-[var(--ds-bg)]">Owner</option>
                    ) : (
                      owners.map((o) => (
                        <option key={o.id} value={o.id} className="bg-[var(--ds-bg)]">
                          {o.name}
                        </option>
                      ))
                    )}
                  </NativeSelect>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="tEntity" className="text-xs font-semibold text-[var(--ds-text-secondary)]">Linked Student / Lead</Label>
                  <NativeSelect
                    id="tEntity"
                    className="w-full h-9 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] outline-none cursor-pointer"
                    value={newTask.linkedPerson || ""}
                    onChange={(e) => setNewTask({ ...newTask, linkedPerson: e.target.value })}
                  >
                    <option value="" className="bg-[var(--ds-bg)]">None (General task)</option>
                    {people.map((p) => (
                      <option key={p.value} value={p.value} className="bg-[var(--ds-bg)]">
                        {p.label}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tPriority" className="text-xs font-semibold text-[var(--ds-text-secondary)]">Priority</Label>
                  <NativeSelect
                    id="tPriority"
                    className="w-full h-9 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-[var(--ds-text)] outline-none cursor-pointer"
                    value={newTask.priority || "Medium"}
                    onChange={(e) => setNewTask({ ...newTask, priority: e.target.value as CRMTask["priority"] })}
                  >
                    <option value="High" className="bg-[var(--ds-bg)]">High</option>
                    <option value="Urgent" className="bg-[var(--ds-bg)]">Urgent</option>
                    <option value="Medium" className="bg-[var(--ds-bg)]">Medium</option>
                    <option value="Low" className="bg-[var(--ds-bg)]">Low</option>
                  </NativeSelect>
                </div>
              </div>
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowAddModal(false)}
                className="text-xs text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] rounded-[8px]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white text-xs font-semibold rounded-[8px]"
              >
                Save Task
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
