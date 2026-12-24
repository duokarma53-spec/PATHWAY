"use client"

import * as React from "react"
import Link from "next/link"
import { NativeSelect } from "@/components/ui/select"
import {
  Search,
  Download,
  Phone,
  MessageCircle,
  Calendar,
  Trash2,
  Users,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PriorityBadge } from "@/components/ui/status-badge"
import { EmptyState } from "@/components/ui/empty-state"
import {
  ClearFiltersButton,
  ListPagination,
  SortableHead,
  SortState,
  toggleSort,
} from "@/components/ui/data-table-controls"
import type { Lead } from "@/lib/crm-types"
import { toast } from "sonner"
import { createClient } from "@/lib/supabase/client"
import {
  LEAD_STATUS_UI_TO_DB,
  convertLeadToStudentRecord,
  mapDbLeadToLead,
} from "@/lib/leads/lead-mapper"

type LeadSortKey = "name" | "destination" | "source" | "counsellor" | "status" | "priority" | "createdDate"

const PRIORITY_RANK: Record<string, number> = {
  Urgent: 4,
  High: 3,
  Medium: 2,
  Low: 1,
}

const PAGE_SIZE = 15

export function LeadsClientView({
  initialTab = "all",
}: {
  initialTab?: "all" | "enquiries" | "uncontacted"
}) {
  const [activeTab, setActiveTab] = React.useState<"all" | "enquiries" | "uncontacted">(initialTab)
  const [leads, setLeads] = React.useState<Lead[]>([])
  const [loading, setLoading] = React.useState(true)
  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState("ALL")
  const [priorityFilter, setPriorityFilter] = React.useState("ALL")
  const [destFilter, setDestFilter] = React.useState("ALL")
  const [sourceFilter, setSourceFilter] = React.useState("ALL")
  const [selectedLeads, setSelectedLeads] = React.useState<string[]>([])
  const [sort, setSort] = React.useState<SortState<LeadSortKey>>({
    key: "createdDate",
    direction: "desc",
  })
  const [page, setPage] = React.useState(1)

  React.useEffect(() => {
    setActiveTab(initialTab)
  }, [initialTab])

  React.useEffect(() => {
    const supabase = createClient()

    async function fetchLiveLeads() {
      try {
        const { data, error } = await supabase
          .from("leads")
          .select("*, profiles(full_name)")
          .order("created_at", { ascending: false })

        if (error) {
          toast.error("Failed to load leads: " + error.message)
          return
        }
        if (data !== null) {
          setLeads(data.map((row) => mapDbLeadToLead(row, "LD")))
        }
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Failed to load leads")
      } finally {
        setLoading(false)
      }
    }

    fetchLiveLeads()

    const channel = supabase
      .channel("leads_client_sync")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "leads" }, (payload) => {
        const newLead = mapDbLeadToLead(payload.new)
        setLeads((prev) => [newLead, ...prev.filter((p) => p.id !== newLead.id)])
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "leads" }, (payload) => {
        const updatedLead = mapDbLeadToLead(payload.new)
        setLeads((prev) => prev.map((l) => (l.id === updatedLead.id ? updatedLead : l)))
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "leads" }, (payload) => {
        const deletedId = payload.old?.id
        if (deletedId) {
          setLeads((prev) => prev.filter((l) => l.id !== deletedId))
          setSelectedLeads((prev) => prev.filter((selId) => selId !== deletedId))
        }
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  React.useEffect(() => {
    setPage(1)
  }, [activeTab, search, statusFilter, priorityFilter, destFilter, sourceFilter, sort])

  const tabLeads = React.useMemo(() => {
    if (activeTab === "enquiries") return leads.filter((l) => l.leadSource === "Website")
    if (activeTab === "uncontacted") return leads.filter((l) => l.status === "New")
    return leads
  }, [leads, activeTab])

  const hasActiveFilters =
    search !== "" ||
    statusFilter !== "ALL" ||
    priorityFilter !== "ALL" ||
    destFilter !== "ALL" ||
    sourceFilter !== "ALL"

  const clearFilters = () => {
    setSearch("")
    setStatusFilter("ALL")
    setPriorityFilter("ALL")
    setDestFilter("ALL")
    setSourceFilter("ALL")
  }

  const countries = React.useMemo(() => {
    return Array.from(new Set(leads.map((l) => l.preferredDestination).filter(Boolean))).sort()
  }, [leads])

  const filteredLeads = React.useMemo(() => {
    const q = search.toLowerCase().trim()
    const filtered = tabLeads.filter((lead) => {
      const matchesSearch =
        !q ||
        lead.name.toLowerCase().includes(q) ||
        lead.email.toLowerCase().includes(q) ||
        lead.phone.toLowerCase().includes(q) ||
        lead.leadCode.toLowerCase().includes(q) ||
        lead.course.toLowerCase().includes(q)

      const matchesStatus = statusFilter === "ALL" || lead.status === statusFilter
      const matchesPriority = priorityFilter === "ALL" || lead.priority === priorityFilter
      const matchesDest = destFilter === "ALL" || lead.preferredDestination === destFilter
      const matchesSource = sourceFilter === "ALL" || lead.leadSource === sourceFilter

      return matchesSearch && matchesStatus && matchesPriority && matchesDest && matchesSource
    })

    const mult = sort.direction === "asc" ? 1 : -1
    return [...filtered].sort((a, b) => {
      switch (sort.key) {
        case "name":
          return a.name.localeCompare(b.name) * mult
        case "destination":
          return a.preferredDestination.localeCompare(b.preferredDestination) * mult
        case "source":
          return a.leadSource.localeCompare(b.leadSource) * mult
        case "counsellor":
          return a.assignedCounsellor.localeCompare(b.assignedCounsellor) * mult
        case "status":
          return a.status.localeCompare(b.status) * mult
        case "priority":
          return ((PRIORITY_RANK[a.priority] || 0) - (PRIORITY_RANK[b.priority] || 0)) * mult
        case "createdDate":
        default:
          return (
            (new Date(a.createdDate || 0).getTime() - new Date(b.createdDate || 0).getTime()) * mult
          )
      }
    })
  }, [tabLeads, search, statusFilter, priorityFilter, destFilter, sourceFilter, sort])

  const pagedLeads = React.useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filteredLeads.slice(start, start + PAGE_SIZE)
  }, [filteredLeads, page])

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedLeads(pagedLeads.map((l) => l.id))
    } else {
      setSelectedLeads([])
    }
  }

  const handleSelectLead = (id: string) => {
    setSelectedLeads((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const handleStatusChange = async (id: string, newStatus: Lead["status"]) => {
    const previous = leads
    const today = new Date().toISOString().split("T")[0]
    setLeads((prev) =>
      prev.map((l) => (l.id === id ? { ...l, status: newStatus, lastContacted: today } : l))
    )

    try {
      const supabase = createClient()
      if (newStatus === "Converted to Student") {
        const target = previous.find((l) => l.id === id)
        if (!target) throw new Error("Lead not found")
        await convertLeadToStudentRecord(supabase, target)
      } else {
        const { error } = await supabase
          .from("leads")
          .update({
            status: LEAD_STATUS_UI_TO_DB[newStatus] || "new",
            last_contacted_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", id)
        if (error) throw error
      }
      toast.success(`Lead status updated to ${newStatus}`)
    } catch (err: unknown) {
      setLeads(previous)
      toast.error(err instanceof Error ? err.message : "Failed to save lead status")
    }
  }

  const handleBulkStatus = async (newStatus: Lead["status"]) => {
    if (selectedLeads.length === 0) return
    const targetIds = [...selectedLeads]
    const previous = leads
    const supabase = createClient()

    try {
      if (newStatus === "Converted to Student") {
        const selectedRecords = previous.filter((l) => targetIds.includes(l.id))
        for (const leadItem of selectedRecords) {
          await convertLeadToStudentRecord(supabase, leadItem)
        }
      } else {
        const { error } = await supabase
          .from("leads")
          .update({
            status: LEAD_STATUS_UI_TO_DB[newStatus] || "new",
            last_contacted_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .in("id", targetIds)
        if (error) throw error
      }

      setLeads((prev) =>
        prev.map((l) => (targetIds.includes(l.id) ? { ...l, status: newStatus } : l))
      )
      setSelectedLeads([])
      toast.success(`Updated ${targetIds.length} lead(s) to ${newStatus}`)
    } catch (err: unknown) {
      setLeads(previous)
      toast.error(err instanceof Error ? err.message : "Failed to update selected leads")
    }
  }

  const handleDeleteLead = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete lead "${name}"?`)) {
      return
    }

    const snapshot = leads.find((l) => l.id === id)
    setLeads((prev) => prev.filter((l) => l.id !== id))
    setSelectedLeads((prev) => prev.filter((selId) => selId !== id))

    try {
      const supabase = createClient()
      const { error } = await supabase.from("leads").delete().eq("id", id)
      if (error) {
        if (snapshot) setLeads((prev) => [snapshot, ...prev.filter((l) => l.id !== id)])
        toast.error(`Failed to delete lead "${name}": ${error.message}`)
        return
      }
      toast.success(`Lead "${name}" deleted`)
    } catch {
      if (snapshot) setLeads((prev) => [snapshot, ...prev.filter((l) => l.id !== id)])
      toast.error("Failed to delete lead")
    }
  }

  const handleBulkDelete = async () => {
    if (!window.confirm(`Are you sure you want to delete ${selectedLeads.length} selected leads?`)) {
      return
    }
    const toDelete = [...selectedLeads]
    const snapshots = leads.filter((l) => toDelete.includes(l.id))

    setLeads((prev) => prev.filter((l) => !toDelete.includes(l.id)))
    setSelectedLeads([])

    try {
      const supabase = createClient()
      const { error } = await supabase.from("leads").delete().in("id", toDelete)
      if (error) {
        setLeads((prev) => [...snapshots, ...prev])
        setSelectedLeads(toDelete)
        toast.error(`Failed to delete leads: ${error.message}`)
        return
      }
      toast.success(`Deleted ${toDelete.length} leads`)
    } catch {
      setLeads((prev) => [...snapshots, ...prev])
      setSelectedLeads(toDelete)
      toast.error("Failed to delete leads")
    }
  }

  const handleExportCSV = () => {
    const headers = [
      "Lead Code",
      "Name",
      "Email",
      "Phone",
      "Destination",
      "Course",
      "Intake",
      "Source",
      "Status",
      "Priority",
      "Counsellor",
    ]
    const rows = filteredLeads.map((l) => [
      l.leadCode,
      `"${l.name}"`,
      l.email,
      l.phone,
      `"${l.preferredDestination}"`,
      `"${l.course}"`,
      l.intake,
      l.leadSource,
      l.status,
      l.priority,
      `"${l.assignedCounsellor}"`,
    ])
    const csvContent =
      "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `pathway_crm_leads_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast.success(`Exported ${filteredLeads.length} leads to CSV`)
  }

  const websiteCount = leads.filter((l) => l.leadSource === "Website").length
  const uncontactedCount = leads.filter((l) => l.status === "New").length

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-bold text-[var(--ds-text)]">Leads</h1>
          <p className="text-[14px] text-[var(--ds-text-secondary)] mt-0.5">
            Student enquiries from website, WhatsApp, phone and walk-ins.
          </p>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={handleExportCSV}
          className="self-start md:self-auto"
        >
          <Download className="h-4 w-4 mr-1.5" />
          Export CSV
        </Button>
      </div>

      {/* Tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as "all" | "enquiries" | "uncontacted")}
      >
        <TabsList>
          <TabsTrigger value="all">All ({leads.length})</TabsTrigger>
          <TabsTrigger value="enquiries">Website enquiries ({websiteCount})</TabsTrigger>
          <TabsTrigger value="uncontacted">Uncontacted ({uncontactedCount})</TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Filter & Search Bar */}
      <Card>
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
            <div className="relative flex-1 min-w-0">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ds-text-secondary)]" />
              <Input
                placeholder="Search by name, email, phone, course or code..."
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
                <option value="New">New</option>
                <option value="Contacted">Contacted</option>
                <option value="Counselling Scheduled">Counselling Scheduled</option>
                <option value="Counselling Completed">Counselling Completed</option>
                <option value="Interested">Interested</option>
                <option value="Application Started">Application Started</option>
                <option value="Converted to Student">Converted to Student</option>
                <option value="Not Interested">Not Interested</option>
                <option value="Lost">Lost</option>
              </NativeSelect>

              <NativeSelect
                aria-label="Filter by priority"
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
                aria-label="Filter by country"
                value={destFilter}
                onChange={(e) => setDestFilter(e.target.value)}
                className="h-9 sm:w-auto"
              >
                <option value="ALL">All Countries</option>
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </NativeSelect>

              <NativeSelect
                aria-label="Filter by source"
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="h-9 sm:w-auto"
              >
                <option value="ALL">All Sources</option>
                <option value="Website">Website</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Phone">Phone</option>
                <option value="Walk-in">Walk-in</option>
                <option value="Referral">Referral</option>
                <option value="Instagram">Instagram</option>
              </NativeSelect>

              <ClearFiltersButton visible={hasActiveFilters} onClear={clearFilters} />
            </div>
          </div>

          {selectedLeads.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)]">
              <span className="text-[12px] font-semibold text-[var(--ds-text)] tabular-nums">
                {selectedLeads.length} lead{selectedLeads.length > 1 ? "s" : ""} selected
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleBulkStatus("Contacted")}
                >
                  Mark Contacted
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleBulkStatus("Counselling Scheduled")}
                >
                  Schedule Counselling
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleBulkStatus("Converted to Student")}
                >
                  Convert to Student
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={handleBulkDelete}
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1" />
                  Delete Selected
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Main Leads Table */}
      <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-[14px] tabular-nums">
            <thead>
              <tr className="border-b border-[var(--ds-border)] bg-[var(--ds-bg)]">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    aria-label="Select all visible leads"
                    checked={pagedLeads.length > 0 && selectedLeads.length === pagedLeads.length}
                    onChange={handleSelectAll}
                    className="rounded border-[var(--ds-border)] bg-[var(--ds-surface)] accent-[var(--ds-accent)] cursor-pointer"
                  />
                </th>
                <SortableHead
                  label="Lead / Student"
                  active={sort.key === "name"}
                  direction={sort.direction}
                  onSort={() => setSort((s) => toggleSort(s, "name"))}
                />
                <SortableHead
                  label="Destination & Course"
                  active={sort.key === "destination"}
                  direction={sort.direction}
                  onSort={() => setSort((s) => toggleSort(s, "destination"))}
                />
                <SortableHead
                  label="Source"
                  active={sort.key === "source"}
                  direction={sort.direction}
                  onSort={() => setSort((s) => toggleSort(s, "source"))}
                />
                <SortableHead
                  label="Counsellor"
                  active={sort.key === "counsellor"}
                  direction={sort.direction}
                  onSort={() => setSort((s) => toggleSort(s, "counsellor"))}
                />
                <SortableHead
                  label="Status"
                  active={sort.key === "status"}
                  direction={sort.direction}
                  onSort={() => setSort((s) => toggleSort(s, "status"))}
                />
                <SortableHead
                  label="Priority"
                  active={sort.key === "priority"}
                  direction={sort.direction}
                  onSort={() => setSort((s) => toggleSort(s, "priority"))}
                />
                <SortableHead
                  label="Created"
                  active={sort.key === "createdDate"}
                  direction={sort.direction}
                  onSort={() => setSort((s) => toggleSort(s, "createdDate"))}
                />
                <th className="py-3 px-4 text-right text-[12px] font-semibold text-[var(--ds-text-secondary)]">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ds-border)]">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-[var(--ds-text-secondary)]">
                    Loading leads...
                  </td>
                </tr>
              ) : tabLeads.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-6">
                    <EmptyState
                      icon={Users}
                      title={
                        activeTab === "enquiries"
                          ? "No website enquiries yet"
                          : activeTab === "uncontacted"
                          ? "No uncontacted enquiries"
                          : "No leads recorded yet"
                      }
                      description={
                        activeTab === "uncontacted"
                          ? "Every lead in your pipeline has already been contacted."
                          : "Use the New menu in the top bar to add your first lead."
                      }
                      className="border-0"
                    />
                  </td>
                </tr>
              ) : filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-6">
                    <EmptyState
                      icon={Search}
                      title="No leads match your filters"
                      description="Try adjusting your search query or clearing the active filters."
                      actionLabel="Clear filters"
                      onAction={clearFilters}
                      className="border-0"
                    />
                  </td>
                </tr>
              ) : (
                pagedLeads.map((lead) => {
                  const isSelected = selectedLeads.includes(lead.id)
                  const isNew = lead.status === "New"

                  return (
                    <tr
                      key={lead.id}
                      className={`hover:bg-[var(--ds-bg)] transition-colors ${
                        isSelected ? "bg-[var(--ds-accent-subtle)]" : ""
                      }`}
                    >
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          aria-label={`Select ${lead.name}`}
                          checked={isSelected}
                          onChange={() => handleSelectLead(lead.id)}
                          className="rounded border-[var(--ds-border)] bg-[var(--ds-surface)] accent-[var(--ds-accent)] cursor-pointer"
                        />
                      </td>

                      <td className="py-3 px-3 min-w-[200px]">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-[4px] bg-[var(--ds-accent-subtle)] border border-[var(--ds-border)] flex items-center justify-center font-semibold text-[12px] text-[var(--ds-accent)] shrink-0">
                            {lead.avatar || lead.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <Link
                                href={`/leads/${lead.id}`}
                                className="font-semibold text-[var(--ds-text)] hover:text-[var(--ds-accent)] truncate"
                              >
                                {lead.name}
                              </Link>
                              {isNew && (
                                <span className="px-1.5 py-0.5 rounded-[4px] text-[12px] font-medium bg-[var(--ds-warning-subtle)] text-[var(--ds-warning)] border border-[var(--ds-border)]">
                                  New
                                </span>
                              )}
                            </div>
                            <div className="text-[12px] text-[var(--ds-text-secondary)] flex items-center gap-1.5 mt-0.5">
                              <span>{lead.leadCode}</span>
                              <span>•</span>
                              <span>{lead.phone}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 min-w-[180px]">
                        <p className="font-medium text-[var(--ds-text)]">{lead.course}</p>
                        <p className="text-[12px] text-[var(--ds-text-secondary)] mt-0.5">
                          {lead.preferredDestination} • {lead.intake}
                        </p>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap text-[12px] text-[var(--ds-text-secondary)]">
                        {lead.leadSource}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap text-[12px] font-medium text-[var(--ds-text)]">
                        {lead.assignedCounsellor}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <NativeSelect
                          aria-label={`Change status for ${lead.name}`}
                          value={lead.status}
                          onChange={(e) => handleStatusChange(lead.id, e.target.value as Lead["status"])}
                          className="h-8 text-[12px]"
                        >
                          <option value="New">New</option>
                          <option value="Contacted">Contacted</option>
                          <option value="Counselling Scheduled">Counselling Scheduled</option>
                          <option value="Counselling Completed">Counselling Completed</option>
                          <option value="Interested">Interested</option>
                          <option value="Application Started">Application Started</option>
                          <option value="Converted to Student">Converted to Student</option>
                          <option value="Not Interested">Not Interested</option>
                          <option value="Lost">Lost</option>
                        </NativeSelect>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <PriorityBadge priority={lead.priority} />
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap text-[12px] text-[var(--ds-text-secondary)]">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5" />
                          <span>{lead.createdDate || "—"}</span>
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <a
                            href={`https://wa.me/${lead.phone.replace(/[^0-9]/g, "")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-[4px] text-[var(--ds-success)] hover:bg-[var(--ds-success-subtle)] transition-colors"
                            title="Open WhatsApp Chat"
                            aria-label={`WhatsApp ${lead.name}`}
                          >
                            <MessageCircle className="h-4 w-4" />
                          </a>
                          <a
                            href={`tel:${lead.phone}`}
                            className="p-1.5 rounded-[4px] text-[var(--ds-accent)] hover:bg-[var(--ds-accent-subtle)] transition-colors"
                            title="Call Lead"
                            aria-label={`Call ${lead.name}`}
                          >
                            <Phone className="h-4 w-4" />
                          </a>
                          <Button variant="ghost" size="sm" asChild>
                            <Link href={`/leads/${lead.id}`}>Open</Link>
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteLead(lead.id, lead.name)}
                            className="h-8 w-8 text-[var(--ds-text-secondary)] hover:text-[var(--ds-danger)] hover:bg-[var(--ds-danger-subtle)]"
                            title="Delete Lead"
                            aria-label={`Delete ${lead.name}`}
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
          totalItems={filteredLeads.length}
          onPageChange={setPage}
        />
      </div>
    </div>
  )
}
