"use client"

import * as React from "react"
import { NativeSelect } from "@/components/ui/select"
import {
  Users,
  Shield,
  Plus,
  Mail,
  Phone,
  CheckCircle2,
  Clock,
  Briefcase,
  GraduationCap,
  FileText,
  Search,
  Filter,
  UserCheck,
  Building2,
  Sparkles,
  ChevronRight,
  ExternalLink
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import type { StaffMember } from "@/lib/crm-types"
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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

const ROLE_COLORS: Record<string, { badge: string; text: string; bg: string }> = {
  "Super Admin": { badge: "border-primary/40 bg-primary/10 text-primary", text: "text-primary", bg: "bg-primary/15" },
  "Admin": { badge: "border-[var(--ds-border)] bg-[var(--ds-warning-subtle)] text-[var(--ds-warning)]", text: "text-[var(--ds-warning)]", bg: "bg-[var(--ds-warning-subtle)]" },
  "Counsellor": { badge: "border-[var(--ds-border)] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)]", text: "text-[var(--ds-accent)]", bg: "bg-[var(--ds-accent-subtle)]" },
  "Staff": { badge: "border-[var(--ds-border)] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)]", text: "text-[var(--ds-accent)]", bg: "bg-[var(--ds-accent-subtle)]" },
}

export function StaffClientView() {
  const [staff, setStaff] = React.useState<StaffMember[]>([])
  const [showAddModal, setShowAddModal] = React.useState(false)
  const [newStaff, setNewStaff] = React.useState<Partial<StaffMember>>({})
  const [search, setSearch] = React.useState("")
  const [roleFilter, setRoleFilter] = React.useState("ALL")
  const [deptFilter, setDeptFilter] = React.useState("ALL")

  React.useEffect(() => {
    const supabase = createClient()
    async function loadStaff() {
      const [profilesRes, leadsRes, studentsRes, appsRes, tasksRes] = await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: true }),
        supabase.from("leads").select("assigned_counsellor"),
        supabase.from("students").select("assigned_counsellor"),
        supabase.from("applications").select("assigned_counsellor"),
        supabase.from("tasks").select("assigned_to, status"),
      ])

      if (profilesRes.data) {
        const mapped: StaffMember[] = profilesRes.data.map((p) => {
          const name = p.full_name || p.email || "Staff"
          const initials = name
            .split(" ")
            .map((w: string) => w[0])
            .join("")
            .slice(0, 2)
            .toUpperCase()
          return {
            id: p.id,
            name,
            avatar: initials || "ST",
            email: p.email || "",
            phone: p.phone || "—",
            role: (p.role as StaffMember["role"]) || "Counsellor",
            department: p.department || "Admissions",
            status: "Active",
            assignedLeads: (leadsRes.data || []).filter((l) => l.assigned_counsellor === p.id).length,
            assignedStudents: (studentsRes.data || []).filter((s) => s.assigned_counsellor === p.id).length,
            pendingFollowups: (tasksRes.data || []).filter((t) => t.assigned_to === p.id && t.status !== "completed").length,
            applications: (appsRes.data || []).filter((a) => a.assigned_counsellor === p.id).length,
            completedTasks: (tasksRes.data || []).filter((t) => t.assigned_to === p.id && t.status === "completed").length,
          }
        })
        setStaff(mapped)
      }
    }
    loadStaff()
  }, [])

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newStaff.name || !newStaff.email) return
    const supabase = createClient()
    const { data, error } = await supabase
      .from("profiles")
      .insert([
        {
          email: newStaff.email,
          full_name: newStaff.name,
          role: newStaff.role || "Counsellor",
          phone: newStaff.phone || null,
          department: newStaff.department || "Admissions",
        },
      ])
      .select()
      .single()

    if (error || !data) {
      toast.error(error?.message || "Failed to register staff profile")
      return
    }

    const member: StaffMember = {
      id: data.id,
      name: data.full_name,
      avatar: data.full_name.slice(0, 2).toUpperCase(),
      email: data.email,
      phone: data.phone || "—",
      role: data.role || "Counsellor",
      department: data.department || "Admissions",
      status: "Active",
      assignedLeads: 0,
      assignedStudents: 0,
      pendingFollowups: 0,
      applications: 0,
      completedTasks: 0,
    }
    setStaff([...staff, member])
    setShowAddModal(false)
    setNewStaff({})
    toast.success(`Staff account for ${member.name} saved to Supabase`)
  }

  // Filter staff based on search, role, and department
  const filteredStaff = React.useMemo(() => {
    return staff.filter((s) => {
      const matchSearch =
        search === "" ||
        s.name.toLowerCase().includes(search.toLowerCase()) ||
        s.email.toLowerCase().includes(search.toLowerCase()) ||
        s.department.toLowerCase().includes(search.toLowerCase()) ||
        s.role.toLowerCase().includes(search.toLowerCase())

      const matchRole = roleFilter === "ALL" || s.role === roleFilter
      const matchDept = deptFilter === "ALL" || s.department === deptFilter

      return matchSearch && matchRole && matchDept
    })
  }, [staff, search, roleFilter, deptFilter])

  // Summary Metrics
  const totalLeads = staff.reduce((acc, s) => acc + (s.assignedLeads || 0), 0)
  const totalStudents = staff.reduce((acc, s) => acc + (s.assignedStudents || 0), 0)
  const totalApps = staff.reduce((acc, s) => acc + (s.applications || 0), 0)
  const totalTasks = staff.reduce((acc, s) => acc + (s.completedTasks || 0), 0)

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
              Staff & Team Management
            </h1>
            <span className="px-3 py-1 rounded-[4px] bg-primary/15 text-primary text-xs font-semibold border border-primary/25 inline-flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-[4px] bg-primary animate-pulse" />
              {staff.length} Active Personnel
            </span>
          </div>
          <p className="text-xs md:text-sm text-muted-foreground mt-1">
            Super Admin console to manage counselors, workload distribution, active students, and role governance.
          </p>
        </div>

        <Button
          onClick={() => setShowAddModal(true)}
          className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold rounded-[8px] text-xs flex items-center gap-2 px-4 h-10 transition-all"
        >
          <Plus className="h-4 w-4" /> Add Team Member
        </Button>
      </div>

      {/* Team Aggregates Ribbon */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] relative overflow-hidden group">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-primary/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-muted-foreground">Total Workload Leads</span>
            <div className="h-8 w-8 rounded-[8px] bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <Users className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-foreground mt-2 tabular-nums">{totalLeads}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">Distributed across {staff.length} advisors</p>
        </div>

        <div className="p-4 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] relative overflow-hidden group">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-emerald-500/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-muted-foreground">Active Students</span>
            <div className="h-8 w-8 rounded-[8px] bg-[var(--ds-success-subtle)] border border-[var(--ds-border)] flex items-center justify-center text-[var(--ds-success)]">
              <GraduationCap className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-[var(--ds-success)] mt-2 tabular-nums">{totalStudents}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">Enrolled with assigned counselors</p>
        </div>

        <div className="p-4 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] relative overflow-hidden group">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-sky-500/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-muted-foreground">Managed Applications</span>
            <div className="h-8 w-8 rounded-[8px] bg-[var(--ds-accent-subtle)] border border-[var(--ds-border)] flex items-center justify-center text-[var(--ds-accent)]">
              <FileText className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-[var(--ds-accent)] mt-2 tabular-nums">{totalApps}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">Live submissions & visa files</p>
        </div>

        <div className="p-4 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] relative overflow-hidden group">
          <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-amber-500/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-muted-foreground">Tasks Completed</span>
            <div className="h-8 w-8 rounded-[8px] bg-[var(--ds-warning-subtle)] border border-[var(--ds-border)] flex items-center justify-center text-[var(--ds-warning)]">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </div>
          <p className="text-2xl font-bold text-[var(--ds-warning)] mt-2 tabular-nums">{totalTasks}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">Resolved counselor action items</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 w-full sm:min-w-[240px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search team member by name, corporate email, or department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 h-10 rounded-[8px] bg-[var(--ds-bg)] border-[var(--ds-border)] text-xs text-foreground placeholder:text-muted-foreground focus:border-primary/50 w-full"
          />
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2.5 w-full md:w-auto">
          <NativeSelect
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-10 w-full sm:w-auto truncate rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-foreground font-medium outline-none hover:border-[var(--ds-border)] transition-colors"
          >
            <option value="ALL">All Roles</option>
            <option value="Super Admin">Super Admin</option>
            <option value="Admin">Admin</option>
            <option value="Counsellor">Counsellor</option>
            <option value="Staff">Staff</option>
          </NativeSelect>

          <NativeSelect
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-10 w-full sm:w-auto truncate rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-foreground font-medium outline-none hover:border-[var(--ds-border)] transition-colors"
          >
            <option value="ALL">All Departments</option>
            <option value="Admissions">Admissions</option>
            <option value="Visa Processing">Visa Processing</option>
            <option value="Student Support">Student Support</option>
            <option value="Management">Management</option>
          </NativeSelect>
        </div>
      </div>

      {/* Staff Grid */}
      {filteredStaff.length === 0 ? (
        <div className="py-16 text-center rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] flex flex-col items-center justify-center space-y-3">
          <div className="h-12 w-12 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)] flex items-center justify-center text-muted-foreground">
            <Users className="h-6 w-6 text-primary" />
          </div>
          <h3 className="text-base font-semibold text-foreground">No personnel match your filters</h3>
          <p className="text-xs text-muted-foreground max-w-sm">
            Try adjusting your search query, role selection, or department filters.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => { setSearch(""); setRoleFilter("ALL"); setDeptFilter("ALL"); }}
            className="border-[var(--ds-border)] text-xs"
          >
            Reset Filters
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredStaff.map((s) => {
            const roleStyle = ROLE_COLORS[s.role] || {
              badge: "border-[var(--ds-border)] bg-white/5 text-muted-foreground",
              text: "text-muted-foreground",
              bg: "bg-white/5"
            }

            return (
              <Card
                key={s.id}
                className="border-[var(--ds-border)] bg-[var(--ds-surface)] hover:border-primary/40 transition-all duration-300 relative overflow-hidden group"
              >
                {/* Subtle top edge gradient on hover */}
                <CardContent className="p-6 space-y-5">
                  {/* Profile Header */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className="h-12 w-12 rounded-[4px] bg-[var(--ds-accent-subtle)] border border-[var(--ds-border)] flex items-center justify-center font-semibold text-base text-[var(--ds-accent)] shrink-0">
                        {s.avatar}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-bold text-foreground leading-snug group-hover:text-primary transition-colors">
                            {s.name}
                          </h3>
                        </div>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className={`px-2 py-0.5 rounded-[4px] text-[10px] font-semibold border ${roleStyle.badge}`}>
                            {s.role}
                          </span>
                          <span className="text-white/20 text-xs">•</span>
                          <span className="text-xs text-muted-foreground flex items-center gap-1">
                            <Building2 className="h-3 w-3 text-muted-foreground/70" />
                            {s.department}
                          </span>
                        </div>
                      </div>
                    </div>

                    <span className="px-2.5 py-1 rounded-[4px] text-[10px] font-semibold bg-[var(--ds-success-subtle)] text-[var(--ds-success)] border border-[var(--ds-border)] inline-flex items-center gap-1.5 shrink-0">
                      <span className="h-1.5 w-1.5 rounded-[4px] bg-emerald-400 animate-pulse" />
                      {s.status}
                    </span>
                  </div>

                  {/* Contact Information */}
                  <div className="p-3 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)] grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <a
                      href={`mailto:${s.email}`}
                      className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors truncate"
                      title={s.email}
                    >
                      <Mail className="h-3.5 w-3.5 text-primary shrink-0" />
                      <span className="truncate">{s.email}</span>
                    </a>
                    <a
                      href={`tel:${s.phone}`}
                      className="flex items-center gap-2 text-muted-foreground hover:text-[var(--ds-accent)] transition-colors truncate"
                      title={s.phone}
                    >
                      <Phone className="h-3.5 w-3.5 text-[var(--ds-accent)] shrink-0" />
                      <span className="truncate">{s.phone}</span>
                    </a>
                  </div>

                  {/* Workload Stats Bar */}
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground font-medium mb-2">
                      <span className="text-[10px]">Workload Distribution</span>
                      <span className="text-primary tabular-nums">{s.assignedLeads + s.assignedStudents} Active Cases</span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-center text-xs">
                      <div className="p-2.5 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)] hover:border-[var(--ds-border)] transition-colors">
                        <p className="text-[10px] text-muted-foreground font-medium">Leads</p>
                        <p className="text-base font-bold text-foreground mt-0.5 tabular-nums">{s.assignedLeads}</p>
                      </div>
                      <div className="p-2.5 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)] hover:border-[var(--ds-border)] transition-colors">
                        <p className="text-[10px] text-muted-foreground font-medium">Students</p>
                        <p className="text-base font-bold text-[var(--ds-success)] mt-0.5 tabular-nums">{s.assignedStudents}</p>
                      </div>
                      <div className="p-2.5 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)] hover:border-[var(--ds-border)] transition-colors">
                        <p className="text-[10px] text-muted-foreground font-medium">Apps</p>
                        <p className="text-base font-bold text-[var(--ds-accent)] mt-0.5 tabular-nums">{s.applications}</p>
                      </div>
                      <div className="p-2.5 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)] hover:border-[var(--ds-border)] transition-colors">
                        <p className="text-[10px] text-muted-foreground font-medium">Tasks Done</p>
                        <p className="text-base font-bold text-[var(--ds-warning)] mt-0.5 tabular-nums">{s.completedTasks}</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Add Staff Modal */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent className="max-w-md bg-[var(--ds-surface)] border-[var(--ds-border)] text-white rounded-[8px] p-6">
          <form onSubmit={handleAddSubmit}>
            <DialogHeader>
              <div className="h-10 w-10 rounded-[8px] bg-primary/10 border border-primary/25 flex items-center justify-center text-primary mb-2">
                <Users className="h-5 w-5" />
              </div>
              <DialogTitle className="text-white text-lg font-bold">
                Register Staff / Counsellor Account
              </DialogTitle>
              <DialogDescription className="text-muted-foreground text-xs">
                Grant administrative or counselling access to consultancy personnel.
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-3.5 py-4 text-xs">
              <div className="space-y-1.5">
                <Label htmlFor="sName" className="text-xs font-semibold text-foreground">
                  Full Name *
                </Label>
                <Input
                  id="sName"
                  required
                  placeholder="e.g. Anjali Nair"
                  value={newStaff.name || ""}
                  onChange={(e) => setNewStaff({ ...newStaff, name: e.target.value })}
                  className="bg-[var(--ds-bg)] border-[var(--ds-border)] text-xs h-10 rounded-[8px] text-foreground focus:border-primary/50"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="sEmail" className="text-xs font-semibold text-foreground">
                    Corporate Email *
                  </Label>
                  <Input
                    id="sEmail"
                    type="email"
                    required
                    placeholder="anjali@pathway.com"
                    value={newStaff.email || ""}
                    onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
                    className="bg-[var(--ds-bg)] border-[var(--ds-border)] text-xs h-10 rounded-[8px] text-foreground focus:border-primary/50"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sPhone" className="text-xs font-semibold text-foreground">
                    Phone Number
                  </Label>
                  <Input
                    id="sPhone"
                    placeholder="+91 98200..."
                    value={newStaff.phone || ""}
                    onChange={(e) => setNewStaff({ ...newStaff, phone: e.target.value })}
                    className="bg-[var(--ds-bg)] border-[var(--ds-border)] text-xs h-10 rounded-[8px] text-foreground focus:border-primary/50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="sRole" className="text-xs font-semibold text-foreground">
                    System Role
                  </Label>
                  <NativeSelect
                    id="sRole"
                    className="w-full h-10 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-foreground outline-none focus:border-primary/50"
                    value={newStaff.role || "Counsellor"}
                    onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value as any })}
                  >
                    <option value="Counsellor">Counsellor</option>
                    <option value="Admin">Admin</option>
                    <option value="Staff">Staff</option>
                    <option value="Super Admin">Super Admin</option>
                  </NativeSelect>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sDept" className="text-xs font-semibold text-foreground">
                    Department
                  </Label>
                  <NativeSelect
                    id="sDept"
                    className="w-full h-10 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-foreground outline-none focus:border-primary/50"
                    value={newStaff.department || "Admissions"}
                    onChange={(e) => setNewStaff({ ...newStaff, department: e.target.value as any })}
                  >
                    <option value="Admissions">Admissions</option>
                    <option value="Visa Processing">Visa Processing</option>
                    <option value="Student Support">Student Support</option>
                    <option value="Management">Management</option>
                  </NativeSelect>
                </div>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0 pt-2 border-t border-[var(--ds-border)]">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowAddModal(false)}
                className="text-muted-foreground hover:text-foreground text-xs rounded-[8px]"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs rounded-[8px]"
              >
                Create Account
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
