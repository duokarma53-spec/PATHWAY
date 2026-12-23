"use client"

import * as React from "react"
import { NativeSelect } from "@/components/ui/select"
import {
  Search,
  Download,
  Phone,
  MessageCircle,
  Calendar,
  Sparkles,
  Trash2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { PriorityBadge } from "@/components/ui/status-badge"
import type { Lead } from "@/lib/crm-types"
import Link from "next/link"
import { toast } from "sonner"
import { CRMQuickActions } from "@/components/actions/crm-quick-actions"
import { createClient } from "@/lib/supabase/client"
import {
  LEAD_STATUS_UI_TO_DB,
  convertLeadToStudentRecord,
  mapDbLeadToLead,
} from "@/lib/leads/lead-mapper"

export function LeadsClientView() {
  const [leads, setLeads] = React.useState<Lead[]>([])
  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState("ALL")
  const [priorityFilter, setPriorityFilter] = React.useState("ALL")
  const [destFilter, setDestFilter] = React.useState("ALL")
  const [sourceFilter, setSourceFilter] = React.useState("ALL")
  const [selectedLeads, setSelectedLeads] = React.useState<string[]>([])
  const [sortField] = React.useState<"name" | "createdDate" | "priority">("createdDate")
  const [sortOrder] = React.useState<"asc" | "desc">("desc")

  // Live Supabase Leads Sync & Real-time Subscriptions (INSERT / UPDATE / DELETE)
  React.useEffect(() => {
    const supabase = createClient();

    async function fetchLiveLeads() {
      try {
        const { data, error } = await supabase
          .from("leads")
          .select("*, profiles(full_name)")
          .order("created_at", { ascending: false });

        if (error) {
          console.error("Error fetching leads:", error);
          toast.error("Failed to load leads: " + error.message);
          return;
        }
        if (data !== null) {
          setLeads(data.map((row) => mapDbLeadToLead(row, "LD")));
        }
      } catch (err) {
        console.error("Unexpected error fetching leads:", err);
      }
    }

    fetchLiveLeads();

    // Subscribe to ALL changes on the leads table (INSERT, UPDATE, DELETE)
    const channel = supabase
      .channel("leads_client_sync")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "leads" },
        (payload) => {
          const newLead = mapDbLeadToLead(payload.new);
          setLeads((prev) => [newLead, ...prev.filter((p) => p.id !== newLead.id)]);
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "leads" },
        (payload) => {
          const updatedLead = mapDbLeadToLead(payload.new);
          setLeads((prev) =>
            prev.map((l) => (l.id === updatedLead.id ? updatedLead : l))
          );
        }
      )
      .on(
        "postgres_changes",
        { event: "DELETE", schema: "public", table: "leads" },
        (payload) => {
          const deletedId = payload.old?.id;
          if (deletedId) {
            setLeads((prev) => prev.filter((l) => l.id !== deletedId));
            setSelectedLeads((prev) => prev.filter((selId) => selId !== deletedId));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Filter & Search logic
  const filteredLeads = React.useMemo(() => {
    return leads.filter((lead) => {
      const matchesSearch =
        search === "" ||
        lead.name.toLowerCase().includes(search.toLowerCase()) ||
        lead.email.toLowerCase().includes(search.toLowerCase()) ||
        lead.phone.includes(search) ||
        lead.leadCode.toLowerCase().includes(search.toLowerCase()) ||
        lead.course.toLowerCase().includes(search.toLowerCase())

      const matchesStatus = statusFilter === "ALL" || lead.status === statusFilter
      const matchesPriority = priorityFilter === "ALL" || lead.priority === priorityFilter
      const matchesDest = destFilter === "ALL" || lead.preferredDestination === destFilter
      const matchesSource = sourceFilter === "ALL" || lead.leadSource === sourceFilter

      return matchesSearch && matchesStatus && matchesPriority && matchesDest && matchesSource
    }).sort((a, b) => {
      if (sortField === "name") {
        return sortOrder === "asc" ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name)
      }
      if (sortField === "createdDate") {
        return sortOrder === "asc"
          ? new Date(a.createdDate).getTime() - new Date(b.createdDate).getTime()
          : new Date(b.createdDate).getTime() - new Date(a.createdDate).getTime()
      }
      return 0
    })
  }, [leads, search, statusFilter, priorityFilter, destFilter, sourceFilter, sortField, sortOrder])

  // Bulk selection
  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedLeads(filteredLeads.map((l) => l.id))
    } else {
      setSelectedLeads([])
    }
  }

  const handleSelectLead = (id: string) => {
    setSelectedLeads((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  // Quick inline status change persisted to Supabase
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

  // Bulk status update persisted to Supabase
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

  // Delete single lead
  const handleDeleteLead = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete lead "${name}"?`)) {
      return;
    }

    const snapshot = leads.find((l) => l.id === id);
    setLeads((prev) => prev.filter((l) => l.id !== id));
    setSelectedLeads((prev) => prev.filter((selId) => selId !== id));

    try {
      const supabase = createClient();
      const { error } = await supabase.from("leads").delete().eq("id", id);
      if (error) {
        console.error("Supabase delete error:", error);
        if (snapshot) {
          setLeads((prev) => [snapshot, ...prev.filter((l) => l.id !== id)]);
        }
        toast.error(`Failed to delete lead "${name}": ${error.message}`);
        return;
      }
      toast.success(`Lead "${name}" deleted`);
    } catch (err) {
      console.error(err);
      if (snapshot) {
        setLeads((prev) => [snapshot, ...prev.filter((l) => l.id !== id)]);
      }
      toast.error("Failed to delete lead");
    }
  };

  // Bulk delete leads
  const handleBulkDelete = async () => {
    if (!window.confirm(`Are you sure you want to delete ${selectedLeads.length} selected leads?`)) {
      return;
    }
    const toDelete = [...selectedLeads];
    const snapshots = leads.filter((l) => toDelete.includes(l.id));

    setLeads((prev) => prev.filter((l) => !toDelete.includes(l.id)));
    setSelectedLeads([]);

    try {
      const supabase = createClient();
      const { error } = await supabase.from("leads").delete().in("id", toDelete);
      if (error) {
        console.error("Supabase bulk delete error:", error);
        setLeads((prev) => [...snapshots, ...prev]);
        setSelectedLeads(toDelete);
        toast.error(`Failed to delete leads: ${error.message}`);
        return;
      }
      toast.success(`Deleted ${toDelete.length} leads`);
    } catch (err) {
      console.error(err);
      setLeads((prev) => [...snapshots, ...prev]);
      setSelectedLeads(toDelete);
      toast.error("Failed to delete leads");
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = ["Lead Code", "Name", "Email", "Phone", "Destination", "Course", "Intake", "Source", "Status", "Priority", "Counsellor"]
    const rows = filteredLeads.map(l => [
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
      `"${l.assignedCounsellor}"`
    ])
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.join(","))].join("\n")
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `pathway_crm_leads_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast.success(`Exported ${filteredLeads.length} leads to CSV`)
  }

  // Metrics
  const totalCount = leads.length
  const newCount = leads.filter(l => l.status === "New").length
  const scheduledCount = leads.filter(l => l.status === "Counselling Scheduled").length
  const appStartedCount = leads.filter(l => l.status === "Application Started").length
  const convertedCount = leads.filter(l => l.status === "Converted to Student").length

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* ── Top Header ────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-[var(--ds-text)]">
              Leads Directory
            </h1>
            <span className="px-2.5 py-0.5 rounded-[4px] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] text-xs font-bold border border-[var(--ds-accent)]">
              {leads.length} Active Leads
            </span>
          </div>
          <p className="text-xs md:text-sm text-[var(--ds-text-secondary)] mt-1">
            Real-time pipeline of student inquiries from website, WhatsApp, phone, and walk-ins.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            className="rounded-[8px] border-[var(--ds-border)] bg-[var(--ds-surface)] text-xs text-[var(--ds-text)] hover:bg-[var(--ds-bg)] hover:border-[var(--ds-border)] h-9 flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5 text-[var(--ds-accent)]" /> Export CSV
          </Button>
          <CRMQuickActions />
        </div>
      </div>

      {/* ── Quick Metrics Filter Bar ──────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div
          onClick={() => setStatusFilter("ALL")}
          className={`cursor-pointer p-3.5 rounded-[8px] border transition-all ${
            statusFilter === "ALL"
              ? "bg-[var(--ds-accent-subtle)] border-[var(--ds-accent)]"
              : "bg-[var(--ds-surface)] border-[var(--ds-border)] hover:border-[var(--ds-border)]"
          }`}
        >
          <p className="text-[11px] font-medium text-[var(--ds-text-secondary)]">Total Leads</p>
          <p className="text-xl md:text-2xl font-bold text-[var(--ds-text)] mt-0.5 tabular-nums">{totalCount}</p>
        </div>

        <div
          onClick={() => setStatusFilter("New")}
          className={`cursor-pointer p-3.5 rounded-[8px] border transition-all ${
            statusFilter === "New"
              ? "bg-[var(--ds-warning-subtle)] border-[var(--ds-border)]"
              : "bg-[var(--ds-surface)] border-[var(--ds-border)] hover:border-[var(--ds-border)]"
          }`}
        >
          <p className="text-[11px] font-medium text-[var(--ds-warning)] flex items-center gap-1">
            <Sparkles className="h-3 w-3" /> New Inquiries
          </p>
          <p className="text-xl md:text-2xl font-bold text-[var(--ds-warning)] mt-0.5 tabular-nums">{newCount}</p>
        </div>

        <div
          onClick={() => setStatusFilter("Counselling Scheduled")}
          className={`cursor-pointer p-3.5 rounded-[8px] border transition-all ${
            statusFilter === "Counselling Scheduled"
              ? "bg-[var(--ds-accent-subtle)] border-[var(--ds-border)]"
              : "bg-[var(--ds-surface)] border-[var(--ds-border)] hover:border-[var(--ds-border)]"
          }`}
        >
          <p className="text-[11px] font-medium text-[var(--ds-accent)]">Counselling</p>
          <p className="text-xl md:text-2xl font-bold text-[var(--ds-accent)] mt-0.5 tabular-nums">{scheduledCount}</p>
        </div>

        <div
          onClick={() => setStatusFilter("Application Started")}
          className={`cursor-pointer p-3.5 rounded-[8px] border transition-all ${
            statusFilter === "Application Started"
              ? "bg-[var(--ds-accent-subtle)] border-[var(--ds-border)]"
              : "bg-[var(--ds-surface)] border-[var(--ds-border)] hover:border-[var(--ds-border)]"
          }`}
        >
          <p className="text-[11px] font-medium text-[var(--ds-accent)]">App In Progress</p>
          <p className="text-xl md:text-2xl font-bold text-[var(--ds-accent)] mt-0.5 tabular-nums">{appStartedCount}</p>
        </div>

        <div
          onClick={() => setStatusFilter("Converted to Student")}
          className={`cursor-pointer p-3.5 rounded-[8px] border transition-all ${
            statusFilter === "Converted to Student"
              ? "bg-[var(--ds-success-subtle)] border-[var(--ds-border)]"
              : "bg-[var(--ds-surface)] border-[var(--ds-border)] hover:border-[var(--ds-border)]"
          }`}
        >
          <p className="text-[11px] font-medium text-[var(--ds-success)]">Converted</p>
          <p className="text-xl md:text-2xl font-bold text-[var(--ds-success)] mt-0.5 tabular-nums">{convertedCount}</p>
        </div>
      </div>

      {/* ── Filter and Search Bar ─────────────────────────── */}
      <Card className="border border-[var(--ds-border)] bg-[var(--ds-surface)] rounded-[8px]">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
            {/* Search Input */}
            <div className="relative flex-1 w-full sm:min-w-[260px]">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ds-text-secondary)]" />
              <Input
                placeholder="Search by name, email, phone, course, or ID (e.g. 'LD-1048')..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 h-10 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] text-sm text-[var(--ds-text)] placeholder:text-[var(--ds-text-secondary)] w-full"
              />
            </div>

            {/* Filter Dropdowns */}
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full lg:w-auto">
              {/* Status Filter */}
              <NativeSelect
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9.5 w-full sm:w-auto truncate rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] px-3 text-xs text-[var(--ds-text)] outline-none font-medium focus:border-[var(--ds-accent)] focus:ring-1 focus:ring-[var(--ds-accent)]/25"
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

              {/* Priority Filter */}
              <NativeSelect
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="h-9.5 w-full sm:w-auto truncate rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] px-3 text-xs text-[var(--ds-text)] outline-none font-medium focus:border-[var(--ds-accent)] focus:ring-1 focus:ring-[var(--ds-accent)]/25"
              >
                <option value="ALL">All Priorities</option>
                <option value="Urgent">Urgent</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </NativeSelect>

              {/* Destination Filter */}
              <NativeSelect
                value={destFilter}
                onChange={(e) => setDestFilter(e.target.value)}
                className="h-9.5 w-full sm:w-auto truncate rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] px-3 text-xs text-[var(--ds-text)] outline-none font-medium focus:border-[var(--ds-accent)] focus:ring-1 focus:ring-[var(--ds-accent)]/25"
              >
                <option value="ALL">All Countries</option>
                <option value="United Kingdom">United Kingdom</option>
                <option value="United States">United States</option>
                <option value="Canada">Canada</option>
                <option value="Australia">Australia</option>
              </NativeSelect>

              {/* Source Filter */}
              <NativeSelect
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="h-9.5 w-full sm:w-auto truncate rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] px-3 text-xs text-[var(--ds-text)] outline-none font-medium focus:border-[var(--ds-accent)] focus:ring-1 focus:ring-[var(--ds-accent)]/25"
              >
                <option value="ALL">All Sources</option>
                <option value="Website">Website</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Phone">Phone</option>
                <option value="Walk-in">Walk-in</option>
                <option value="Referral">Referral</option>
                <option value="Instagram">Instagram</option>
              </NativeSelect>

              {(search || statusFilter !== "ALL" || priorityFilter !== "ALL" || destFilter !== "ALL" || sourceFilter !== "ALL") && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setSearch("")
                    setStatusFilter("ALL")
                    setPriorityFilter("ALL")
                    setDestFilter("ALL")
                    setSourceFilter("ALL")
                  }}
                  className="col-span-2 sm:col-span-1 h-9.5 text-xs text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] rounded-[8px] hover:bg-[var(--ds-bg)]"
                >
                  Reset
                </Button>
              )}
            </div>
          </div>

          {/* Floating/Docked Bulk Actions Bar */}
          {selectedLeads.length > 0 && (
            <div className="flex items-center justify-between p-2.5 px-4 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-accent)] animate-in fade-in-50 duration-150">
              <span className="text-xs font-semibold text-[var(--ds-accent)]">
                {selectedLeads.length} lead{selectedLeads.length > 1 ? "s" : ""} selected
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleBulkStatus("Contacted")}
                  className="h-7.5 text-xs rounded-[4px] border-[var(--ds-border)] bg-[var(--ds-surface)] text-[var(--ds-text)] hover:bg-[var(--ds-bg)]"
                >
                  Mark Contacted
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleBulkStatus("Counselling Scheduled")}
                  className="h-7.5 text-xs rounded-[4px] border-[var(--ds-border)] bg-[var(--ds-surface)] text-[var(--ds-text)] hover:bg-[var(--ds-bg)]"
                >
                  Schedule Counselling
                </Button>
                <Button
                  size="sm"
                  onClick={() => handleBulkStatus("Converted to Student")}
                  className="h-7.5 text-xs rounded-[4px] bg-emerald-500 hover:bg-emerald-600 text-white"
                >
                  Convert to Student
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleBulkDelete}
                  className="h-7.5 text-xs rounded-[4px] text-[var(--ds-danger)] border-[var(--ds-danger)]/40 hover:bg-[var(--ds-danger-subtle)] hover:text-[var(--ds-danger)]"
                >
                  <Trash2 className="h-3 w-3 mr-1" />
                  Delete Selected
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ── Main Leads Table ──────────────────────────────── */}
      <Card className="border border-[var(--ds-border)] bg-[var(--ds-surface)] rounded-[8px] overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left border-collapse text-xs md:text-sm">
            <thead>
              <tr className="border-b border-[var(--ds-border)] bg-[var(--ds-bg)] text-[var(--ds-text-secondary)] text-[11px] tracking-wider font-semibold">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={selectedLeads.length === filteredLeads.length && filteredLeads.length > 0}
                    onChange={handleSelectAll}
                    className="rounded border-[var(--ds-border)] bg-[var(--ds-surface)] accent-[var(--ds-accent)] cursor-pointer"
                  />
                </th>
                <th className="py-3 px-3">Lead / Student</th>
                <th className="py-3 px-3">Destination & Course</th>
                <th className="py-3 px-3">Source</th>
                <th className="py-3 px-3">Counsellor</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">Priority</th>
                <th className="py-3 px-3">Next Follow-up</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--ds-border)]">
              {filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-[var(--ds-text-secondary)]">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <div className="h-10 w-10 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)] flex items-center justify-center text-[var(--ds-text-secondary)]">
                        <Search className="h-5 w-5" />
                      </div>
                      <p className="text-sm font-semibold text-[var(--ds-text)]">No leads match your active filters</p>
                      <p className="text-xs text-[var(--ds-text-secondary)]">Try resetting your filter criteria or searching a different term.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredLeads.map((lead) => {
                  const isSelected = selectedLeads.includes(lead.id)
                  const isNew = lead.status === "New"

                  return (
                    <tr
                      key={lead.id}
                      className={`hover:bg-[var(--ds-bg)] transition-colors group ${
                        isSelected ? "bg-[var(--ds-accent-subtle)]" : ""
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="py-3.5 px-4">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleSelectLead(lead.id)}
                          className="rounded border-[var(--ds-border)] bg-[var(--ds-surface)] accent-[var(--ds-accent)] cursor-pointer"
                        />
                      </td>

                      {/* Lead / Student Details */}
                      <td className="py-3.5 px-3 min-w-[200px]">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-[8px] bg-[var(--ds-accent-subtle)] border border-[var(--ds-accent)] flex items-center justify-center font-bold text-xs text-[var(--ds-accent)] shrink-0">
                            {lead.avatar || lead.name.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <Link
                                href={`/leads/${lead.id}`}
                                className="font-semibold text-[var(--ds-text)] hover:text-[var(--ds-accent)] transition-colors flex items-center gap-1"
                              >
                                {lead.name}
                              </Link>
                              {isNew && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[var(--ds-warning-subtle)] text-[var(--ds-warning)] border border-[var(--ds-border)]">
                                  NEW
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[var(--ds-text-secondary)] flex items-center gap-2 mt-0.5">
                              <span className="tabular-nums text-[var(--ds-text-secondary)]">{lead.leadCode}</span>
                              <span>•</span>
                              <span>{lead.phone}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Destination & Course */}
                      <td className="py-3.5 px-3 min-w-[200px]">
                        <p className="font-medium text-[var(--ds-text)] text-xs md:text-sm">{lead.course}</p>
                        <p className="text-[11px] text-[var(--ds-text-secondary)] mt-0.5">
                          {lead.preferredDestination} • <span className="text-[var(--ds-accent)] font-medium">{lead.intake}</span>
                        </p>
                      </td>

                      {/* Source */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span className="text-xs px-2 py-0.5 rounded-[4px] bg-[var(--ds-bg)] text-[var(--ds-text-secondary)] border border-[var(--ds-border)] font-medium">
                          {lead.leadSource}
                        </span>
                      </td>

                      {/* Assigned Counsellor */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="h-6 w-6 rounded-[4px] bg-[var(--ds-bg)] border border-[var(--ds-border)] flex items-center justify-center text-[10px] font-semibold text-[var(--ds-text)]">
                            {lead.counsellorAvatar || lead.assignedCounsellor.slice(0, 2).toUpperCase()}
                          </div>
                          <span className="text-xs font-medium text-[var(--ds-text)]">{lead.assignedCounsellor}</span>
                        </div>
                      </td>

                      {/* Status (inline save) */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <NativeSelect
                          aria-label={`Change status for ${lead.name}`}
                          value={lead.status}
                          onChange={(e) => handleStatusChange(lead.id, e.target.value as Lead["status"])}
                          className="h-8 rounded-[4px] border border-[var(--ds-border)] bg-[var(--ds-surface)] px-2 text-xs text-[var(--ds-text)] outline-none font-medium focus:border-[var(--ds-accent)]"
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

                      {/* Priority */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <PriorityBadge priority={lead.priority} />
                      </td>

                      {/* Next Follow-up */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-xs">
                          <Calendar className="h-3.5 w-3.5 text-[var(--ds-text-secondary)]" />
                          <span className={lead.priority === "Urgent" ? "text-[var(--ds-danger)] font-semibold" : "text-[var(--ds-text-secondary)]"}>
                            {lead.nextFollowUp}
                          </span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Quick WhatsApp call button */}
                          <a
                            href={`https://wa.me/${lead.phone.replace(/[^0-9]/g, "")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-[4px] text-[var(--ds-success)] hover:bg-[var(--ds-success-subtle)] transition-colors"
                            title="Open WhatsApp Chat"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </a>
                          <a
                            href={`tel:${lead.phone}`}
                            className="p-1.5 rounded-[4px] text-[var(--ds-accent)] hover:bg-[var(--ds-accent-subtle)] transition-colors"
                            title="Call Lead"
                          >
                            <Phone className="h-4 w-4" />
                          </a>

                          <Button
                            variant="ghost"
                            size="sm"
                            asChild
                            className="h-8 px-2.5 text-xs rounded-[8px] text-[var(--ds-text)] hover:text-[var(--ds-accent)] hover:bg-[var(--ds-bg)]"
                          >
                            <Link href={`/leads/${lead.id}`}>
                              View Profile
                            </Link>
                          </Button>

                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteLead(lead.id, lead.name)}
                            className="h-8 w-8 p-0 text-[var(--ds-text-secondary)] hover:text-[var(--ds-danger)] hover:bg-[var(--ds-danger-subtle)] rounded-[8px] transition-colors"
                            title="Delete Lead"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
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
      </Card>
    </div>
  )
}
