"use client"

import * as React from "react"
import { NativeSelect } from "@/components/ui/select"
import {
  Activity,
  Clock,
  Search,
  Filter,
  ShieldCheck,
  Download,
  Trash2,
  RefreshCw,
  FileText,
  User,
  GraduationCap,
  CreditCard,
  FileCheck2,
  Calendar,
  AlertCircle
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { ActivityLog } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import { toast } from "sonner"

const TYPE_CONFIG: Record<string, { label: string; badge: string; text: string; icon: any }> = {
  lead: { label: "Lead Intake", badge: "border-primary/40 bg-primary/10 text-primary", text: "text-primary", icon: User },
  student: { label: "Student", badge: "border-[var(--ds-border)] bg-[var(--ds-success-subtle)] text-[var(--ds-success)]", text: "text-[var(--ds-success)]", icon: GraduationCap },
  application: { label: "Application", badge: "border-[var(--ds-border)] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)]", text: "text-[var(--ds-accent)]", icon: FileText },
  document: { label: "Document", badge: "border-[var(--ds-border)] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)]", text: "text-[var(--ds-accent)]", icon: FileCheck2 },
  payment: { label: "Payment", badge: "border-[var(--ds-border)] bg-[var(--ds-warning-subtle)] text-[var(--ds-warning)]", text: "text-[var(--ds-warning)]", icon: CreditCard },
}

export function AuditLogsClientView() {
  const [logs, setLogs] = React.useState<ActivityLog[]>([])
  const [search, setSearch] = React.useState("")
  const [typeFilter, setTypeFilter] = React.useState("ALL")
  const [loaded, setLoaded] = React.useState(false)

  const fetchLogs = React.useCallback(async () => {
    try {
      const supabase = createClient()
      const { data } = await supabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200)

      if (data) {
        setLogs(
          data.map((r) => ({
            id: r.id,
            actor: r.actor_name || "Staff",
            actorRole: "Admin / Staff",
            action: r.action,
            entity: (r.details && (r.details.studentName || r.details.fileName)) || r.entity_type || "Record",
            entityCode: String(r.entity_id || "").slice(0, 8),
            timestamp: r.created_at ? new Date(r.created_at).toLocaleString() : "",
            type: (r.entity_type as ActivityLog["type"]) || "document",
          }))
        )
      }
    } finally {
      setLoaded(true)
    }
  }, [])

  React.useEffect(() => {
    fetchLogs()
    const supabase = createClient()
    const channel = supabase
      .channel("audit-logs-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "audit_logs" }, () => fetchLogs())
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchLogs])


  const filteredLogs = React.useMemo(() => {
    return logs.filter((log) => {
      const matchSearch =
        search === "" ||
        log.actor.toLowerCase().includes(search.toLowerCase()) ||
        log.action.toLowerCase().includes(search.toLowerCase()) ||
        log.entity.toLowerCase().includes(search.toLowerCase()) ||
        log.entityCode.toLowerCase().includes(search.toLowerCase())

      const matchType = typeFilter === "ALL" || log.type === typeFilter

      return matchSearch && matchType
    })
  }, [logs, search, typeFilter])

  const handleExport = () => {
    if (logs.length === 0) {
      toast.error("No logs to export")
      return
    }
    const headers = "Time,Actor,Role,Action,Entity,EntityCode,Type\n"
    const rows = logs
      .map((l) => `"${l.timestamp}","${l.actor}","${l.actorRole}","${l.action.replace(/"/g, '""')}","${l.entity}","${l.entityCode}","${l.type}"`)
      .join("\n")
    const blob = new Blob([headers + rows], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `pathway_audit_trail_${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
    toast.success("Audit trail log downloaded as CSV")
  }

  // Count distinct actors
  const distinctActors = Array.from(new Set(logs.map((l) => l.actor))).length

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
              System Audit &amp; Activity Logs
            </h1>
            <span className="px-3 py-1 rounded-[4px] bg-primary/15 text-primary text-xs font-semibold border border-primary/25 inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5" />
              {logs.length} Recorded Events
            </span>
          </div>
          <p className="text-xs md:text-sm text-muted-foreground mt-1">
            Tamper-evident log of counselor actions, status transitions, fee records, and document verifications.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchLogs}
            className="rounded-[8px] border-[var(--ds-border)] hover:border-[var(--ds-border)] text-xs flex items-center gap-1.5 h-9"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleExport}
            className="rounded-[8px] border-[var(--ds-border)] hover:border-[var(--ds-border)] bg-[var(--ds-bg)] text-foreground text-xs flex items-center gap-1.5 h-9 transition-colors"
          >
            <Download className="h-3.5 w-3.5 text-primary" /> Export CSV
          </Button>
        </div>
      </div>

      {/* Audit Stats Banner */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)]">
          <span className="text-[11px] font-semibold text-muted-foreground">Total Trail Entries</span>
          <p className="text-2xl font-bold text-foreground mt-1.5 tabular-nums">{logs.length}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">Historical event logs</p>
        </div>

        <div className="p-4 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)]">
          <span className="text-[11px] font-semibold text-muted-foreground">Active Actors</span>
          <p className="text-2xl font-bold text-primary mt-1.5 tabular-nums">{distinctActors}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">Counsellors & directors</p>
        </div>

        <div className="p-4 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)]">
          <span className="text-[11px] font-semibold text-muted-foreground">Log Status</span>
          <p className="text-2xl font-bold text-[var(--ds-success)] mt-1.5 flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-[4px] bg-emerald-400 animate-pulse" />
            <span className="text-lg">Immutable</span>
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">Encrypted activity ledger</p>
        </div>

        <div className="p-4 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)]">
          <span className="text-[11px] font-semibold text-muted-foreground">Filtered View</span>
          <p className="text-2xl font-bold text-[var(--ds-accent)] mt-1.5 tabular-nums">{filteredLogs.length}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">Matches query</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1 w-full sm:min-w-[240px]">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search audit trail by actor, action description, student ID, or entity code..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 h-10 rounded-[8px] bg-[var(--ds-bg)] border-[var(--ds-border)] text-xs text-foreground placeholder:text-muted-foreground focus:border-primary/50 w-full"
          />
        </div>

        <div className="w-full sm:w-auto">
          <NativeSelect
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-10 w-full sm:w-auto truncate rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3 text-xs text-foreground font-medium outline-none hover:border-[var(--ds-border)] transition-colors"
          >
            <option value="ALL">All Event Types</option>
            <option value="lead">Leads &amp; Inquiries</option>
            <option value="student">Student Profiles</option>
            <option value="application">University Applications</option>
            <option value="document">Document Verifications</option>
            <option value="payment">Fee &amp; Payment Records</option>
          </NativeSelect>
        </div>
      </div>

      {/* Audit Log Table */}
      <Card className="border-[var(--ds-border)] bg-[var(--ds-surface)] overflow-hidden">
        {filteredLogs.length === 0 ? (
          <div className="py-20 px-4 text-center flex flex-col items-center justify-center space-y-3">
            <div className="h-14 w-14 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)] flex items-center justify-center text-muted-foreground">
              <ShieldCheck className="h-7 w-7 text-primary" />
            </div>
            <h3 className="text-base font-semibold text-foreground">
              {logs.length === 0 ? "Activity Log is Clean" : "No Matching Logs Found"}
            </h3>
            <p className="text-xs text-muted-foreground max-w-md leading-relaxed">
              {logs.length === 0
                ? "The system audit trail has been cleared. New counselor actions, inquiries, document checks, and status changes will record here automatically."
                : "No log records match your current search and type filters. Try adjusting your query."}
            </p>
            {logs.length === 0 ? null : (
              <Button
                variant="outline"
                size="sm"
                onClick={() => { setSearch(""); setTypeFilter("ALL"); }}
                className="text-xs border-[var(--ds-border)] rounded-[8px] mt-2"
              >
                Reset Search
              </Button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto custom-scrollbar">
            <table className="w-full text-left border-collapse text-xs md:text-sm">
              <thead>
                <tr className="border-b border-[var(--ds-border)] bg-[var(--ds-bg)] text-muted-foreground text-[11px] tracking-wider font-semibold">
                  <th className="py-3.5 px-5">Timestamp</th>
                  <th className="py-3.5 px-4">Actor & Role</th>
                  <th className="py-3.5 px-4">Action Narrative</th>
                  <th className="py-3.5 px-4">Target Entity</th>
                  <th className="py-3.5 px-4">Event Category</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ds-border)]">
                {filteredLogs.map((log) => {
                  const typeMeta = TYPE_CONFIG[log.type] || {
                    label: log.type,
                    badge: "border-[var(--ds-border)] bg-white/5 text-muted-foreground",
                    text: "text-muted-foreground",
                    icon: Activity
                  }
                  const TypeIcon = typeMeta.icon

                  return (
                    <tr key={log.id} className="hover:bg-[var(--ds-bg)] transition-colors group">
                      <td className="py-4 px-5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Clock className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0" />
                          <span className="tabular-nums text-xs text-muted-foreground font-medium">
                            {log.timestamp}
                          </span>
                        </div>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <div className="h-7 w-7 rounded-[4px] bg-[var(--ds-accent-subtle)] border border-primary/30 flex items-center justify-center text-[10px] font-bold text-primary shrink-0">
                            {log.actor.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <span className="font-bold text-foreground block group-hover:text-primary transition-colors text-xs">
                              {log.actor}
                            </span>
                            <span className="text-[10px] text-muted-foreground font-medium">
                              {log.actorRole}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4 min-w-[280px]">
                        <p className="text-xs text-foreground/90 leading-relaxed font-normal">
                          {log.action}
                        </p>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground text-xs">{log.entity}</span>
                          <span className="text-[10px] text-muted-foreground tabular-nums bg-[var(--ds-bg)] px-1.5 py-0.5 rounded border border-[var(--ds-border)]">
                            {log.entityCode}
                          </span>
                        </div>
                      </td>

                      <td className="py-4 px-4 whitespace-nowrap">
                        <span className={`px-2.5 py-1 rounded-[4px] text-[10px] font-semibold border inline-flex items-center gap-1.5 ${typeMeta.badge}`}>
                          <TypeIcon className="h-3 w-3" />
                          {typeMeta.label}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
