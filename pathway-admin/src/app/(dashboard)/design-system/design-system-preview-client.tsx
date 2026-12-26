"use client"

import * as React from "react"
import {
  Users,
  GraduationCap,
  FileText,
  IndianRupee,
  Search,
  Plus,
  SlidersHorizontal,
  Bell,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import {
  PwButton,
  PwInput,
  PwTextarea,
  PwSelect,
  PwStatCard,
  PwStatusBadge,
  PwDataTable,
  PwTabs,
  PwModal,
  PwDrawer,
  pwToast,
  PwStatCardSkeleton,
  PwTableSkeleton,
  PwEmptyState,
  PwErrorState,
  type PwColumn,
} from "@/components/design-system"

interface LiveLeadRow {
  id: string
  fullName: string
  destination: string
  course: string
  status: string
  createdAt: string
}

const LEAD_STATUS_LABELS: Record<string, string> = {
  new: "New",
  contacted: "Contacted",
  counselling_scheduled: "Counselling Scheduled",
  counselling_done: "Counselling Completed",
  counselling_completed: "Counselling Completed",
  interested: "Interested",
  application_started: "Application Started",
  converted: "Converted to Student",
  enrolled: "Enrolled",
  not_interested: "Not Interested",
  lost: "Lost",
}

const TOKEN_SWATCHES = [
  { name: "Page Background", hex: "#F4F4F2", varName: "--pw-bg", darkText: true },
  { name: "Card Surface", hex: "#FFFFFF", varName: "--pw-surface", darkText: true },
  { name: "Near-Black Ink", hex: "#1C1B17", varName: "--pw-ink", darkText: false },
  { name: "Orange Accent", hex: "#F05A28", varName: "--pw-orange", darkText: true },
  { name: "Border", hex: "#E6E4DD", varName: "--pw-border", darkText: true },
]

export function DesignSystemPreviewClient() {
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [counts, setCounts] = React.useState({
    leads: 0,
    students: 0,
    applications: 0,
    collectedInr: 0,
  })
  const [recentLeads, setRecentLeads] = React.useState<LiveLeadRow[]>([])

  const [activeTab, setActiveTab] = React.useState<"overview" | "states" | "forms">("overview")
  const [tableSearch, setTableSearch] = React.useState("")
  const [tableStateOverride, setTableStateOverride] = React.useState<"live" | "loading" | "empty" | "error">("live")

  const [modalOpen, setModalOpen] = React.useState(false)
  const [drawerOpen, setDrawerOpen] = React.useState(false)
  const [sampleInput, setSampleInput] = React.useState("")
  const [sampleSelect, setSampleSelect] = React.useState("United Kingdom")
  const [sampleErrorDemo, setSampleErrorDemo] = React.useState("Please enter a valid contact number.")

  const fetchRealMetrics = React.useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const supabase = createClient()
      const [leadsRes, studentsRes, appsRes, paymentsRes] = await Promise.all([
        supabase
          .from("leads")
          .select("id, full_name, destination, course, status, created_at", { count: "exact" })
          .order("created_at", { ascending: false })
          .limit(20),
        supabase.from("students").select("id", { count: "exact", head: true }),
        supabase.from("applications").select("id", { count: "exact", head: true }),
        supabase.from("payments").select("paid_amount"),
      ])

      const firstErr =
        leadsRes.error || studentsRes.error || appsRes.error || paymentsRes.error
      if (firstErr) {
        setLoadError(firstErr.message)
        return
      }

      const collected = (paymentsRes.data || []).reduce(
        (sum, row) => sum + Number(row.paid_amount || 0),
        0
      )

      setCounts({
        leads: leadsRes.count ?? (leadsRes.data || []).length,
        students: studentsRes.count ?? 0,
        applications: appsRes.count ?? 0,
        collectedInr: collected,
      })

      setRecentLeads(
        (leadsRes.data || []).map((row) => ({
          id: row.id,
          fullName: row.full_name || "Prospective Student",
          destination: row.destination || "—",
          course: row.course || "—",
          status: LEAD_STATUS_LABELS[row.status || ""] || row.status || "New",
          createdAt: row.created_at
            ? new Date(row.created_at).toLocaleDateString("en-IN", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })
            : "—",
        }))
      )
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : "Failed to query Supabase")
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchRealMetrics()
  }, [fetchRealMetrics])

  const filteredLeads = React.useMemo(() => {
    const q = tableSearch.trim().toLowerCase()
    if (!q) return recentLeads
    return recentLeads.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.destination.toLowerCase().includes(q) ||
        r.course.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
    )
  }, [recentLeads, tableSearch])

  const columns: PwColumn<LiveLeadRow>[] = [
    {
      key: "fullName",
      header: "Applicant",
      sortable: true,
      sortValue: (r) => r.fullName,
      cell: (r) => <span className="font-semibold text-[var(--pw-ink)]">{r.fullName}</span>,
    },
    {
      key: "destination",
      header: "Destination",
      sortable: true,
      sortValue: (r) => r.destination,
      cell: (r) => <span className="text-[var(--pw-ink-secondary)]">{r.destination}</span>,
    },
    {
      key: "course",
      header: "Course Interest",
      cell: (r) => <span className="text-[var(--pw-ink-secondary)]">{r.course}</span>,
    },
    {
      key: "status",
      header: "Status",
      sortable: true,
      sortValue: (r) => r.status,
      cell: (r) => <PwStatusBadge status={r.status} />,
    },
    {
      key: "createdAt",
      header: "Created",
      align: "right",
      sortable: true,
      sortValue: (r) => r.createdAt,
      cell: (r) => <span className="text-[13px] text-[var(--pw-ink-secondary)]">{r.createdAt}</span>,
    },
  ]

  return (
    <div className="pw-ds-scope -m-4 md:-m-6 min-h-full p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-8 pb-14">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-wider text-[var(--pw-ink-secondary)]">
              Pathway CRM · Design System Preview
            </p>
            <h1 className="text-[28px] md:text-[32px] font-bold tracking-tight text-[var(--pw-ink)] mt-1">
              Shared Tokens &amp; UI Primitives
            </h1>
            <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-1">
              Preview-only showcase backed by live Supabase counts. Existing CRM screens are untouched.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <PwButton type="button" variant="secondary" onClick={() => setDrawerOpen(true)}>
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Open Drawer</span>
            </PwButton>
            <PwButton type="button" variant="primary" onClick={() => setModalOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Open Modal</span>
            </PwButton>
          </div>
        </header>

        {/* Tabs */}
        <section className="flex flex-wrap items-center justify-between gap-3">
          <PwTabs
            ariaLabel="Design system preview sections"
            value={activeTab}
            onValueChange={setActiveTab}
            items={[
              { value: "overview", label: "Tokens, Cards & Table", count: recentLeads.length },
              { value: "forms", label: "Buttons, Inputs & Badges" },
              { value: "states", label: "Loading, Empty & Error" },
            ]}
          />

          <div className="flex flex-wrap items-center gap-2">
            <PwButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => pwToast.success("Saved changes to Supabase", "Record updated in CRM")}
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Success Toast</span>
            </PwButton>
            <PwButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => pwToast.error("Unable to complete action", "Check network or RLS policy")}
            >
              <span>Error Toast</span>
            </PwButton>
          </div>
        </section>

        {loadError && (
          <PwErrorState
            title="Live Supabase query returned an error"
            message={loadError}
            onRetry={fetchRealMetrics}
          />
        )}

        {/* TAB 1: Overview — Palette Swatches, Real Stat Cards & Data Table */}
        {activeTab === "overview" && (
          <div className="space-y-8">
            {/* Palette Tokens */}
            <section className="rounded-[var(--pw-radius-card)] bg-[var(--pw-surface)] border border-[var(--pw-border)] p-6 shadow-[var(--pw-shadow-card)] space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-[18px] font-bold text-[var(--pw-ink)]">Color &amp; Shape Tokens</h2>
                <span className="text-[12px] text-[var(--pw-ink-secondary)]">
                  Card radius 18px · Pill buttons · Thin borders · Soft shadows
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
                {TOKEN_SWATCHES.map((sw) => (
                  <div
                    key={sw.varName}
                    className="rounded-[14px] border border-[var(--pw-border)] overflow-hidden bg-[var(--pw-surface)]"
                  >
                    <div
                      className="h-14 flex items-end p-2.5 text-[11px] font-semibold"
                      style={{
                        backgroundColor: sw.hex,
                        color: sw.darkText ? "#1C1B17" : "#FFFFFF",
                      }}
                    >
                      {sw.hex}
                    </div>
                    <div className="p-2.5">
                      <p className="text-[13px] font-semibold text-[var(--pw-ink)]">{sw.name}</p>
                      <p className="text-[11px] text-[var(--pw-ink-secondary)]">{sw.varName}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Stat Cards with Live Supabase Counts */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[18px] font-bold text-[var(--pw-ink)]">Stat Cards (Live Supabase Data)</h2>
                <PwButton type="button" variant="ghost" size="sm" onClick={fetchRealMetrics}>
                  Refresh counts
                </PwButton>
              </div>
              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  <PwStatCardSkeleton />
                  <PwStatCardSkeleton />
                  <PwStatCardSkeleton />
                  <PwStatCardSkeleton />
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                  <PwStatCard
                    variant="orange"
                    title="Total Enquiries"
                    value={counts.leads}
                    subtitle="Recorded in leads"
                    icon={Users}
                  />
                  <PwStatCard
                    variant="dark"
                    title="Enrolled Students"
                    value={counts.students}
                    subtitle="Active & alumni profiles"
                    icon={GraduationCap}
                  />
                  <PwStatCard
                    title="Applications"
                    value={counts.applications}
                    subtitle="University submissions"
                    icon={FileText}
                  />
                  <PwStatCard
                    title="Collected Revenue"
                    value={`₹${counts.collectedInr.toLocaleString("en-IN")}`}
                    subtitle="From payments ledger"
                    icon={IndianRupee}
                  />
                </div>
              )}
            </section>

            {/* Data Table */}
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[18px] font-bold text-[var(--pw-ink)]">Data Table</h2>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[12px] text-[var(--pw-ink-secondary)] mr-1">State preview:</span>
                  {(["live", "loading", "empty", "error"] as const).map((mode) => (
                    <PwButton
                      key={mode}
                      type="button"
                      size="sm"
                      variant={tableStateOverride === mode ? "dark" : "secondary"}
                      onClick={() => setTableStateOverride(mode)}
                    >
                      {mode.charAt(0).toUpperCase() + mode.slice(1)}
                    </PwButton>
                  ))}
                </div>
              </div>

              <PwDataTable
                title="Recent Enquiries"
                subtitle="Live rows queried directly from Supabase public.leads"
                columns={columns}
                data={tableStateOverride === "empty" ? [] : filteredLeads}
                getRowId={(r) => r.id}
                loading={tableStateOverride === "loading" || (tableStateOverride === "live" && loading)}
                error={
                  tableStateOverride === "error"
                    ? "Simulated connection timeout while fetching public.leads"
                    : tableStateOverride === "live"
                    ? loadError
                    : null
                }
                onRetry={() => {
                  setTableStateOverride("live")
                  fetchRealMetrics()
                }}
                emptyTitle="No matching enquiries"
                emptyDescription="Try clearing search keywords or create a new enquiry."
                emptyActionLabel="Reset view"
                onEmptyAction={() => {
                  setTableSearch("")
                  setTableStateOverride("live")
                }}
                toolbar={
                  <div className="w-60">
                    <PwInput
                      value={tableSearch}
                      onChange={(e) => setTableSearch(e.target.value)}
                      placeholder="Search applicant..."
                      leftIcon={<Search className="h-4 w-4" />}
                    />
                  </div>
                }
              />
            </section>
          </div>
        )}

        {/* TAB 2: Buttons, Inputs, Selects & Badges */}
        {activeTab === "forms" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-[var(--pw-radius-card)] bg-[var(--pw-surface)] border border-[var(--pw-border)] p-6 shadow-[var(--pw-shadow-card)] space-y-5">
              <h2 className="text-[18px] font-bold text-[var(--pw-ink)]">Pill Buttons</h2>
              <p className="text-[13px] text-[var(--pw-ink-secondary)]">
                Orange buttons (`#F05A28`) always pair with near-black (`#1C1B17`) text for legible contrast.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <PwButton variant="primary">Primary Action</PwButton>
                <PwButton variant="dark">Dark Action</PwButton>
                <PwButton variant="secondary">Secondary</PwButton>
                <PwButton variant="ghost">Ghost</PwButton>
                <PwButton variant="danger">Delete</PwButton>
                <PwButton variant="primary" loading>
                  Saving...
                </PwButton>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[var(--pw-border)]">
                <PwButton variant="primary" size="sm">Small Pill</PwButton>
                <PwButton variant="primary" size="md">Medium Pill</PwButton>
                <PwButton variant="primary" size="lg">Large Pill</PwButton>
              </div>
            </section>

            <section className="rounded-[var(--pw-radius-card)] bg-[var(--pw-surface)] border border-[var(--pw-border)] p-6 shadow-[var(--pw-shadow-card)] space-y-4">
              <h2 className="text-[18px] font-bold text-[var(--pw-ink)]">Status Badges</h2>
              <p className="text-[13px] text-[var(--pw-ink-secondary)]">
                Restrained pill badges with semantic dot indicators for CRM workflows.
              </p>
              <div className="flex flex-wrap gap-2">
                <PwStatusBadge status="New" />
                <PwStatusBadge status="Contacted" />
                <PwStatusBadge status="Documents Pending" />
                <PwStatusBadge status="Conditional Offer" />
                <PwStatusBadge status="Unconditional Offer" />
                <PwStatusBadge status="Deposit Pending" />
                <PwStatusBadge status="Deposit Paid" />
                <PwStatusBadge status="Visa Processing" />
                <PwStatusBadge status="Enrolled" />
                <PwStatusBadge status="Completed" />
                <PwStatusBadge status="Overdue" />
                <PwStatusBadge status="Rejected" />
              </div>
            </section>

            <section className="lg:col-span-2 rounded-[var(--pw-radius-card)] bg-[var(--pw-surface)] border border-[var(--pw-border)] p-6 shadow-[var(--pw-shadow-card)] space-y-5">
              <h2 className="text-[18px] font-bold text-[var(--pw-ink)]">Inputs &amp; Selects</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <PwInput
                  label="Student Full Name"
                  placeholder="Enter full name"
                  value={sampleInput}
                  onChange={(e) => setSampleInput(e.target.value)}
                  hint="Matches passport spelling."
                />
                <PwInput
                  label="Contact Number (Error Demo)"
                  placeholder="+91 98765 43210"
                  error={sampleErrorDemo}
                  onChange={(e) => setSampleErrorDemo(e.target.value ? "" : "Please enter a valid contact number.")}
                />
                <PwSelect
                  label="Target Destination"
                  value={sampleSelect}
                  onChange={(e) => setSampleSelect(e.target.value)}
                  hint="Chevron stays clear of long labels."
                >
                  <option value="United Kingdom">United Kingdom</option>
                  <option value="Canada">Canada</option>
                  <option value="United States">United States</option>
                  <option value="Australia">Australia</option>
                </PwSelect>
              </div>
              <PwTextarea
                label="Counsellor Notes"
                placeholder="Write a concise summary of course shortlisting or follow-up steps..."
              />
            </section>
          </div>
        )}

        {/* TAB 3: Skeleton, Empty State, Error State */}
        {activeTab === "states" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <PwStatCardSkeleton />
              <div className="rounded-[var(--pw-radius-card)] border border-[var(--pw-border)] bg-[var(--pw-surface)] shadow-[var(--pw-shadow-card)] overflow-hidden">
                <PwTableSkeleton rows={3} columns={3} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <PwEmptyState
                title="No tasks scheduled today"
                description="Follow-ups and document collection reminders assigned for today will appear here."
                actionLabel="Schedule Follow-up"
                onAction={() => pwToast.info("Triggered empty-state primary action")}
              />
              <div className="flex flex-col justify-center">
                <PwErrorState
                  title="Database query failed"
                  message="Could not reach Supabase endpoint. Your existing data is safe; please retry."
                  onRetry={() => pwToast.info("Retrying query...")}
                />
              </div>
            </div>
          </div>
        )}

        {/* Modal Specimen */}
        <PwModal
          open={modalOpen}
          onOpenChange={setModalOpen}
          title="Example CRM Modal"
          description="Rounded 20px modal surface with keyboard Esc support and accessible focus management."
          footer={
            <>
              <PwButton type="button" variant="secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </PwButton>
              <PwButton
                type="button"
                variant="primary"
                onClick={() => {
                  pwToast.success("Modal action confirmed")
                  setModalOpen(false)
                }}
              >
                Save Changes
              </PwButton>
            </>
          }
        >
          <div className="space-y-4">
            <PwInput label="Record Title" placeholder="e.g. UK Fall 2026 Application" />
            <PwSelect label="Stage">
              <option>Shortlisted</option>
              <option>Documents Pending</option>
              <option>Ready to Apply</option>
            </PwSelect>
          </div>
        </PwModal>

        {/* Drawer Specimen */}
        <PwDrawer
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          title="Example Side Drawer"
          description="Slide-over panel for quick record inspection or inline editing."
          footer={
            <>
              <PwButton type="button" variant="secondary" onClick={() => setDrawerOpen(false)}>
                Close
              </PwButton>
              <PwButton
                type="button"
                variant="primary"
                onClick={() => {
                  pwToast.info("Drawer filter applied")
                  setDrawerOpen(false)
                }}
              >
                Apply Filters
              </PwButton>
            </>
          }
        >
          <div className="space-y-4">
            <PwSelect label="Country">
              <option>All Destinations</option>
              <option>United Kingdom</option>
              <option>Canada</option>
            </PwSelect>
            <PwTextarea label="Filter Notes" placeholder="Optional inspection context..." />
          </div>
        </PwDrawer>
      </div>
    </div>
  )
}
