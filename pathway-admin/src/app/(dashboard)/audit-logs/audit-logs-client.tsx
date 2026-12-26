"use client"

import * as React from "react"
import {
  Activity,
  Clock,
  CreditCard,
  Download,
  FileCheck2,
  FileText,
  GraduationCap,
  RefreshCw,
  Search,
  ShieldCheck,
  User,
} from "lucide-react"
import type { ActivityLog } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error"
import {
  PwButton,
  PwEmptyState,
  PwErrorState,
  PwInput,
  PwSelect,
  PwStatCard,
  PwStatCardSkeleton,
  PwStatusBadge,
  PwTableSkeleton,
  pwToast,
} from "@/components/design-system"

const TYPE_META: Record<
  string,
  { label: string; tone: "orange" | "success" | "info" | "warning" | "neutral"; icon: React.ElementType }
> = {
  lead: { label: "Lead Intake", tone: "orange", icon: User },
  student: { label: "Student", tone: "success", icon: GraduationCap },
  application: { label: "Application", tone: "info", icon: FileText },
  document: { label: "Document", tone: "info", icon: FileCheck2 },
  payment: { label: "Payment", tone: "warning", icon: CreditCard },
}

export function AuditLogsClientView() {
  const [logs, setLogs] = React.useState<ActivityLog[]>([])
  const [search, setSearch] = React.useState("")
  const [typeFilter, setTypeFilter] = React.useState("ALL")
  const [loading, setLoading] = React.useState(true)
  const [fetchError, setFetchError] = React.useState<string | null>(null)

  const fetchLogs = React.useCallback(async () => {
    setFetchError(null)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200)

      if (error) {
        setFetchError(toFriendlyErrorMessage(error, "Unable to load audit logs right now."))
        return
      }

      if (data) {
        setLogs(
          data.map((r) => ({
            id: r.id,
            actor: r.actor_name || "System",
            actorRole: "Owner",
            action: r.action,
            entity:
              (r.details && (r.details.studentName || r.details.fileName)) ||
              r.entity_type ||
              "Record",
            entityCode: String(r.entity_id || "").slice(0, 8),
            timestamp: r.created_at ? new Date(r.created_at).toLocaleString("en-IN") : "",
            type: (r.entity_type as ActivityLog["type"]) || "document",
          }))
        )
      }
    } catch (err) {
      setFetchError(toFriendlyErrorMessage(err, "Unable to load audit logs right now."))
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchLogs()
    const supabase = createClient()
    const channel = supabase
      .channel("audit-logs-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "audit_logs" }, () =>
        fetchLogs()
      )
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [fetchLogs])

  const filteredLogs = React.useMemo(() => {
    const q = search.toLowerCase().trim()
    return logs.filter((log) => {
      const matchSearch =
        !q ||
        log.actor.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.entity.toLowerCase().includes(q) ||
        log.entityCode.toLowerCase().includes(q)
      const matchType = typeFilter === "ALL" || log.type === typeFilter
      return matchSearch && matchType
    })
  }, [logs, search, typeFilter])

  const handleExport = () => {
    if (logs.length === 0) {
      pwToast.error("No logs to export")
      return
    }
    const headers = "Time,Actor,Action,Entity,EntityCode,Type\n"
    const rows = filteredLogs
      .map(
        (l) =>
          `"${l.timestamp}","${l.actor}","${l.action.replace(/"/g, '""')}","${l.entity}","${l.entityCode}","${l.type}"`
      )
      .join("\n")
    const blob = new Blob([headers + rows], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `pathway_audit_trail_${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
    pwToast.success("Audit trail CSV downloaded")
  }

  const distinctActors = Array.from(new Set(logs.map((l) => l.actor))).length

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)]">
            Audit Logs
          </h1>
          <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-0.5">
            Append-only operational activity trail synced from Supabase.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <PwButton type="button" variant="secondary" size="sm" onClick={fetchLogs}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </PwButton>
          <PwButton type="button" variant="secondary" size="sm" onClick={handleExport}>
            <Download className="h-4 w-4" /> Export CSV
          </PwButton>
        </div>
      </div>

      {/* KPIs */}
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
            title="Recorded Events"
            value={logs.length}
            subtitle="Recent ledger entries"
            icon={Activity}
          />
          <PwStatCard
            title="Active Actors"
            value={distinctActors}
            subtitle="Distinct operators"
            icon={User}
          />
          <PwStatCard
            title="Protection"
            value="Append-Only"
            subtitle="Update & delete blocked by RLS"
            icon={ShieldCheck}
          />
          <PwStatCard
            title="Matching Filter"
            value={filteredLogs.length}
            subtitle="Visible entries"
            icon={Search}
          />
        </div>
      )}

      {/* Filter Bar */}
      <div className="pw-liquid-card-opaque pw-liquid-no-lift p-4">
        <span className="pw-liquid-sheen" aria-hidden="true" />
        <div className="relative z-[3] flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex-1 min-w-0">
            <PwInput
              aria-label="Search audit logs"
              placeholder="Search by actor, action, entity, or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>
          <div className="flex items-center gap-2">
            <div className="w-full sm:w-52">
              <PwSelect
                aria-label="Filter logs by type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="ALL">All Event Types</option>
                <option value="lead">Leads &amp; Inquiries</option>
                <option value="student">Student Profiles</option>
                <option value="application">University Applications</option>
                <option value="document">Document Verifications</option>
                <option value="payment">Fee &amp; Payment Records</option>
              </PwSelect>
            </div>
            {(search !== "" || typeFilter !== "ALL") && (
              <PwButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("")
                  setTypeFilter("ALL")
                }}
              >
                Clear filters
              </PwButton>
            )}
          </div>
        </div>
      </div>

      {/* Main Table / States */}
      {loading ? (
        <PwTableSkeleton rows={7} columns={5} />
      ) : fetchError ? (
        <PwErrorState title="Could not load audit logs" message={fetchError} onRetry={fetchLogs} />
      ) : logs.length === 0 ? (
        <PwEmptyState
          icon={ShieldCheck}
          title="No audit events recorded yet"
          description="Operational actions across documents, applications, and security checks appear here automatically."
        />
      ) : filteredLogs.length === 0 ? (
        <PwEmptyState
          icon={Search}
          title="No matching logs found"
          description="Try clearing your search or event category filter."
          actionLabel="Reset Search"
          onAction={() => {
            setSearch("")
            setTypeFilter("ALL")
          }}
        />
      ) : (
        <div className="pw-liquid-card-opaque pw-liquid-no-lift overflow-hidden">
          <span className="pw-liquid-sheen" aria-hidden="true" />
          <div className="relative z-[3]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[14px]">
              <thead>
                <tr className="border-b border-[rgba(246,215,176,0.14)] bg-[rgba(20,13,10,0.52)] text-[12px] font-semibold text-[#C9B5A6]">
                  <th className="py-3 px-5">Timestamp</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Entity</th>
                  <th className="py-3 px-5">Category</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(246,215,176,0.1)]">
                {filteredLogs.map((log) => {
                  const meta = TYPE_META[log.type] || {
                    label: log.type,
                    tone: "neutral" as const,
                    icon: Activity,
                  }
                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-[rgba(246,215,176,0.06)] transition-colors"
                    >
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="flex items-center gap-2 text-[12px] text-[var(--pw-ink-muted)] tabular-nums">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          <span>{log.timestamp}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-semibold text-[var(--pw-ink)] text-[13px]">
                        {log.actor}
                      </td>
                      <td className="py-3.5 px-4 min-w-[260px] text-[13px] text-[var(--pw-ink-secondary)]">
                        {log.action}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-medium text-[var(--pw-ink)] text-[13px] mr-2">
                          {log.entity}
                        </span>
                        {log.entityCode && (
                          <span className="text-[11px] text-[var(--pw-ink-muted)] tabular-nums bg-[var(--pw-surface-subtle)] px-2 py-0.5 rounded-full border border-[var(--pw-border)]">
                            {log.entityCode}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <PwStatusBadge status={meta.label} tone={meta.tone} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          </div>
        </div>
      )}
    </div>
  )
}
