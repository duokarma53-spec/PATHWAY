"use client"

import * as React from "react"
import {
  AlertTriangle,
  Check,
  ExternalLink,
  Newspaper,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  X,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import {
  EDUCATION_CATEGORIES,
  getDisallowedNewsReason,
  hasEncodedEntities,
  normalizeCleanNewsText,
  type EducationCategory,
  type SourceType,
  type VerificationStatus,
} from "@/lib/news/constants"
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

export interface NewsUpdateRow {
  id: string
  headline: string
  description: string
  category: EducationCategory
  published_at: string
  source_name: string
  source_type: SourceType
  article_url: string
  verification_status: VerificationStatus
  is_featured: boolean
  expires_at: string | null
  fetched_at: string
}

interface SyncStatusRow {
  last_synced_at: string | null
  last_success_at: string | null
  last_status: string
  articles_fetched: number
  articles_inserted: number
  articles_expired: number
  error_message: string | null
}

function formatIstDateTime(iso: string | null) {
  if (!iso) return "Not synced yet"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "Unknown"
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  })
}

function formatDateOnly(iso: string | null) {
  if (!iso) return "No expiry"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  })
}

function getRowQualityIssue(row: NewsUpdateRow): string | null {
  const disallowed = getDisallowedNewsReason(row.headline, row.description)
  if (disallowed) return disallowed
  if (hasEncodedEntities(row.headline) || hasEncodedEntities(row.description)) {
    return "Contains HTML entity codes (&nbsp;)"
  }
  return null
}

export function UpdatesClientView() {
  const [rows, setRows] = React.useState<NewsUpdateRow[]>([])
  const [syncStatus, setSyncStatus] = React.useState<SyncStatusRow | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [fetchError, setFetchError] = React.useState<string | null>(null)
  const [syncing, setSyncing] = React.useState(false)

  const [statusTab, setStatusTab] = React.useState<string>("pending")
  const [categoryFilter, setCategoryFilter] = React.useState<string>("All")
  const [search, setSearch] = React.useState("")

  const [modalOpen, setModalOpen] = React.useState(false)
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [dirty, setDirty] = React.useState(false)
  const [formErrors, setFormErrors] = React.useState<Record<string, string>>({})

  const [form, setForm] = React.useState({
    headline: "",
    description: "",
    category: "Important Education Notifications" as EducationCategory,
    source_name: "Pathway Education Consultancy",
    source_type: "manual" as SourceType,
    article_url: "",
    published_at: new Date().toISOString().slice(0, 10),
    expires_at: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    verification_status: "pending" as VerificationStatus,
    is_featured: false,
  })

  const loadData = React.useCallback(async () => {
    setFetchError(null)
    try {
      const supabase = createClient()
      const [{ data: items, error }, { data: sync }] = await Promise.all([
        supabase
          .from("news_updates")
          .select("*")
          .order("published_at", { ascending: false })
          .limit(300),
        supabase.from("news_sync_status").select("*").eq("id", "global").maybeSingle(),
      ])

      if (error) {
        setFetchError(error.message || "Could not load education updates.")
        return
      }
      if (items) {
        setRows(items as NewsUpdateRow[])
      }
      if (sync) setSyncStatus(sync as SyncStatusRow)
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : "Could not load education updates")
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    loadData()
  }, [loadData])

  const handleSyncNow = async () => {
    setSyncing(true)
    try {
      const res = await fetch("/api/news/sync", { method: "POST" })
      const data = await res.json()
      if (!res.ok || !data.ok) {
        pwToast.error("Feed sync failed", data.error)
      } else {
        pwToast.success(
          `Synced ${data.feedsOk} feeds`,
          `${data.inserted} new Draft item(s) collected for review.`
        )
        await loadData()
      }
    } catch {
      pwToast.error("Network error while running feed sync")
    } finally {
      setSyncing(false)
    }
  }

  const updateRowStatus = async (
    id: string,
    patch: Partial<Pick<NewsUpdateRow, "verification_status" | "is_featured" | "headline" | "category">>
  ) => {
    const supabase = createClient()
    const { error } = await supabase.from("news_updates").update(patch).eq("id", id)
    if (error) {
      pwToast.error("Failed to update status", error.message)
      return
    }
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))
    pwToast.success("Update saved")
  }

  const deleteRow = async (id: string) => {
    if (!window.confirm("Remove this update permanently?")) return
    const supabase = createClient()
    const { error } = await supabase.from("news_updates").delete().eq("id", id)
    if (error) {
      pwToast.error("Failed to delete update", error.message)
      return
    }
    setRows((prev) => prev.filter((r) => r.id !== id))
    pwToast.success("Update removed")
  }

  const openCreateModal = () => {
    setEditingId(null)
    setFormErrors({})
    setDirty(false)
    setForm({
      headline: "",
      description: "",
      category: "Important Education Notifications",
      source_name: "Pathway Education Consultancy",
      source_type: "manual",
      article_url: "https://",
      published_at: new Date().toISOString().slice(0, 10),
      expires_at: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      verification_status: "pending",
      is_featured: false,
    })
    setModalOpen(true)
  }

  const openEditModal = (row: NewsUpdateRow) => {
    setEditingId(row.id)
    setFormErrors({})
    setDirty(false)
    setForm({
      headline: normalizeCleanNewsText(row.headline),
      description: normalizeCleanNewsText(row.description),
      category: row.category,
      source_name: normalizeCleanNewsText(row.source_name),
      source_type: row.source_type,
      article_url: row.article_url,
      published_at: row.published_at.slice(0, 10),
      expires_at: row.expires_at ? row.expires_at.slice(0, 10) : "",
      verification_status: row.verification_status,
      is_featured: row.is_featured,
    })
    setModalOpen(true)
  }

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    const cleanHeadline = normalizeCleanNewsText(form.headline)
    const cleanDescription = normalizeCleanNewsText(form.description)
    const cleanSource = normalizeCleanNewsText(form.source_name)

    if (!cleanHeadline) errs.headline = "Title / headline is required."
    if (!cleanDescription) errs.description = "Summary is required."
    if (!cleanSource) errs.source_name = "Source name is required."
    if (!/^https?:\/\/.+/.test(form.article_url.trim())) {
      errs.article_url = "Valid URL starting with http(s):// is required."
    }

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs)
      return
    }

    setSaving(true)
    try {
      const supabase = createClient()
      const payload = {
        headline: cleanHeadline,
        description: cleanDescription,
        category: form.category,
        source_name: cleanSource,
        source_type: form.source_type,
        article_url: form.article_url.trim(),
        published_at: new Date(`${form.published_at}T09:00:00+05:30`).toISOString(),
        expires_at: form.expires_at
          ? new Date(`${form.expires_at}T23:59:59+05:30`).toISOString()
          : null,
        verification_status: form.verification_status,
        is_featured: form.verification_status === "rejected" ? false : form.is_featured,
      }

      if (editingId) {
        const { error } = await supabase.from("news_updates").update(payload).eq("id", editingId)
        if (error) throw error
        pwToast.success("Update saved")
      } else {
        const hashBuffer = await crypto.subtle.digest(
          "SHA-256",
          new TextEncoder().encode(`${payload.article_url}:${payload.headline}:${Date.now()}`)
        )
        const url_hash = Array.from(new Uint8Array(hashBuffer))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("")

        const { error } = await supabase.from("news_updates").insert([
          {
            ...payload,
            url_hash,
          },
        ])
        if (error) throw error
        pwToast.success(
          form.verification_status === "approved"
            ? "Announcement published"
            : "Announcement saved as Draft"
        )
      }

      setModalOpen(false)
      setDirty(false)
      await loadData()
    } catch (err: unknown) {
      pwToast.error(err instanceof Error ? err.message : "Failed to save update")
    } finally {
      setSaving(false)
    }
  }

  const nowMs = Date.now()
  const flaggedRows = React.useMemo(
    () => rows.filter((r) => Boolean(getRowQualityIssue(r))),
    [rows]
  )

  const counts = {
    pending: rows.filter((r) => r.verification_status === "pending").length,
    approved: rows.filter((r) => r.verification_status === "approved").length,
    featured: rows.filter((r) => r.is_featured).length,
    flagged: flaggedRows.length,
    rejected: rows.filter((r) => r.verification_status === "rejected").length,
    expired: rows.filter((r) => r.expires_at && new Date(r.expires_at).getTime() < nowMs).length,
  }

  const filtered = rows.filter((r) => {
    if (statusTab === "pending" && r.verification_status !== "pending") return false
    if (statusTab === "approved" && r.verification_status !== "approved") return false
    if (statusTab === "featured" && !r.is_featured) return false
    if (statusTab === "flagged" && !getRowQualityIssue(r)) return false
    if (statusTab === "rejected" && r.verification_status !== "rejected") return false
    if (statusTab === "expired" && !(r.expires_at && new Date(r.expires_at).getTime() < nowMs)) {
      return false
    }
    if (categoryFilter !== "All" && r.category !== categoryFilter) return false
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      return (
        r.headline.toLowerCase().includes(q) ||
        r.source_name.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q)
      )
    }
    return true
  })

  const tabItems = [
    { value: "pending", label: "Draft", count: counts.pending },
    { value: "approved", label: "Approved", count: counts.approved },
    { value: "featured", label: "Featured", count: counts.featured },
    { value: "flagged", label: "Flagged", count: counts.flagged },
    { value: "rejected", label: "Hidden / Rejected", count: counts.rejected },
    { value: "expired", label: "Expired", count: counts.expired },
    { value: "all", label: "All", count: rows.length },
  ]

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)]">
            Education Updates
          </h1>
          <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-0.5">
            Synced updates start as Draft and only appear on the public website once approved.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <PwButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleSyncNow}
            loading={syncing}
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Syncing..." : "Sync Official Feeds"}
          </PwButton>
          <PwButton type="button" variant="primary" size="sm" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            Add Announcement
          </PwButton>
        </div>
      </div>

      {/* KPI Strip */}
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
            title="Draft Queue"
            value={counts.pending}
            subtitle="Awaiting approval"
            icon={Newspaper}
            variant={counts.pending > 0 ? "orange" : "default"}
          />
          <PwStatCard
            title="Live Public"
            value={counts.approved}
            subtitle={`${counts.featured} featured`}
            icon={ShieldCheck}
          />
          <PwStatCard
            title="Flagged Items"
            value={counts.flagged}
            subtitle="Entities, untitled, or static pages"
            icon={AlertTriangle}
          />
          <PwStatCard
            title="Last Sync"
            value={syncStatus?.last_status?.toUpperCase() || "IDLE"}
            subtitle={formatIstDateTime(syncStatus?.last_synced_at ?? null)}
            icon={RefreshCw}
          />
        </div>
      )}

      {/* Tabs + Filters */}
      <div className="flex flex-col gap-3">
        <div className="overflow-x-auto pb-1">
          <PwTabs
            ariaLabel="Updates moderation views"
            items={tabItems}
            value={statusTab}
            onValueChange={setStatusTab}
          />
        </div>

        <div className="pw-liquid-card-opaque pw-liquid-no-lift p-4">
          <span className="pw-liquid-sheen" aria-hidden="true" />
          <div className="relative z-[3] flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="flex-1 min-w-0">
              <PwInput
                aria-label="Search updates"
                placeholder="Search headline or source..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="h-4 w-4" />}
              />
            </div>
            <div className="w-full sm:w-64">
              <PwSelect
                aria-label="Filter updates by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="All">All categories</option>
                {EDUCATION_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </PwSelect>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <PwTableSkeleton rows={7} columns={5} />
      ) : fetchError ? (
        <PwErrorState
          title="Could not load education updates"
          message={fetchError}
          onRetry={loadData}
        />
      ) : filtered.length === 0 ? (
        <PwEmptyState
          icon={Newspaper}
          title={rows.length === 0 ? "No education updates yet" : "No matching updates"}
          description={
            rows.length === 0
              ? "Click Sync Official Feeds to fetch announcements into Draft, or add an announcement manually."
              : "Try switching tabs or clearing your category/search filters."
          }
          actionLabel={rows.length === 0 ? "Sync Official Feeds" : "View All Updates"}
          onAction={
            rows.length === 0
              ? handleSyncNow
              : () => {
                  setStatusTab("all")
                  setCategoryFilter("All")
                  setSearch("")
                }
          }
        />
      ) : (
        <div className="pw-liquid-card-opaque pw-liquid-no-lift overflow-hidden">
          <span className="pw-liquid-sheen" aria-hidden="true" />
          <div className="relative z-[3]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[14px] tabular-nums">
              <thead>
                <tr className="border-b border-[rgba(246,215,176,0.14)] bg-[rgba(20,13,10,0.52)] text-[12px] font-semibold text-[#C9B5A6]">
                  <th className="py-3 px-5">Title &amp; Summary</th>
                  <th className="py-3 px-3">Category</th>
                  <th className="py-3 px-3">Source &amp; Status</th>
                  <th className="py-3 px-3">Published</th>
                  <th className="py-3 px-3">Expires</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(246,215,176,0.1)]">
                {filtered.map((row) => {
                  const cleanTitle = normalizeCleanNewsText(row.headline)
                  const cleanDesc = normalizeCleanNewsText(row.description)
                  const qualityIssue = getRowQualityIssue(row)
                  const statusLabel =
                    row.verification_status === "pending"
                      ? "Draft"
                      : row.verification_status === "approved"
                      ? "Approved"
                      : "Rejected"

                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-[rgba(246,215,176,0.06)] transition-colors"
                    >
                      <td className="py-3.5 px-5 max-w-md align-top">
                        <div className="flex items-start gap-2">
                          {row.is_featured && (
                            <Star
                              className="h-4 w-4 text-[var(--pw-orange)] fill-[var(--pw-orange)] shrink-0 mt-0.5"
                              aria-label="Featured"
                            />
                          )}
                          <div className="min-w-0">
                            <a
                              href={row.article_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-[14px] text-[var(--pw-ink)] hover:text-[var(--pw-orange-hover)] inline-flex items-center gap-1"
                            >
                              <span className="line-clamp-2">{cleanTitle || row.headline}</span>
                              <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60" />
                            </a>
                            <p className="text-[12px] text-[var(--pw-ink-secondary)] mt-1 line-clamp-2">
                              {cleanDesc}
                            </p>
                            {qualityIssue && (
                              <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[var(--pw-warning-soft)] border border-[var(--pw-border)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--pw-warning)]">
                                <AlertTriangle className="h-3 w-3" /> {qualityIssue}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-top whitespace-nowrap">
                        <select
                          aria-label={`Category for ${cleanTitle}`}
                          value={row.category}
                          onChange={(e) =>
                            updateRowStatus(row.id, {
                              category: e.target.value as EducationCategory,
                            })
                          }
                          className="h-8 rounded-full border border-[var(--pw-border)] bg-[var(--pw-surface)] px-3 text-[12px] font-medium text-[var(--pw-ink)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pw-orange)]"
                        >
                          {EDUCATION_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-3.5 px-3 align-top">
                        <div className="space-y-1">
                          <div className="text-[13px] font-medium text-[var(--pw-ink)]">
                            {row.source_name}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <PwStatusBadge
                              status={statusLabel}
                              tone={
                                row.verification_status === "approved"
                                  ? "success"
                                  : row.verification_status === "pending"
                                  ? "warning"
                                  : "danger"
                              }
                            />
                            {row.source_type === "official" && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--pw-success)]">
                                <ShieldCheck className="h-3 w-3" /> Official
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-top whitespace-nowrap text-[12px] text-[var(--pw-ink)]">
                        {formatDateOnly(row.published_at)}
                      </td>

                      <td className="py-3.5 px-3 align-top whitespace-nowrap text-[12px] text-[var(--pw-ink-secondary)]">
                        {formatDateOnly(row.expires_at)}
                      </td>

                      <td className="py-3.5 px-5 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {row.verification_status !== "approved" && (
                            <PwButton
                              type="button"
                              size="sm"
                              variant="primary"
                              onClick={() =>
                                updateRowStatus(row.id, { verification_status: "approved" })
                              }
                              title="Approve for public site"
                            >
                              <Check className="h-3.5 w-3.5" /> Approve
                            </PwButton>
                          )}
                          {row.verification_status !== "rejected" && (
                            <PwButton
                              type="button"
                              size="icon"
                              variant="ghost"
                              onClick={() =>
                                updateRowStatus(row.id, {
                                  verification_status: "rejected",
                                  is_featured: false,
                                })
                              }
                              title="Hide / reject from public website"
                              aria-label={`Hide ${cleanTitle}`}
                            >
                              <X className="h-4 w-4 text-[var(--pw-danger)]" />
                            </PwButton>
                          )}
                          <PwButton
                            type="button"
                            size="icon"
                            variant={row.is_featured ? "dark" : "ghost"}
                            onClick={() =>
                              updateRowStatus(row.id, { is_featured: !row.is_featured })
                            }
                            title={row.is_featured ? "Unfeature" : "Feature on homepage"}
                            aria-label={`Toggle feature for ${cleanTitle}`}
                          >
                            <Star className="h-3.5 w-3.5" />
                          </PwButton>
                          <PwButton
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => openEditModal(row)}
                            title="Edit title & category"
                            aria-label={`Edit ${cleanTitle}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </PwButton>
                          <PwButton
                            type="button"
                            size="icon"
                            variant="ghost"
                            onClick={() => deleteRow(row.id)}
                            title="Delete permanently"
                            aria-label={`Delete ${cleanTitle}`}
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
          </div>
        </div>
      )}

      {/* Create / Edit Announcement Modal */}
      <PwModal
        open={modalOpen}
        onOpenChange={(open) => {
          if (!open && dirty && !window.confirm("You have unsaved changes. Discard them?")) return
          setModalOpen(open)
          if (!open) {
            setFormErrors({})
            setDirty(false)
          }
        }}
        title={editingId ? "Edit Update Title, Category & Details" : "Add Official Announcement"}
        description="Only items marked Approved with a future expiry appear on the public website."
        size="lg"
      >
        <form noValidate onSubmit={handleSaveModal} className="space-y-4">
          <PwInput
            id="upd-headline"
            label="Title / Headline *"
            value={form.headline}
            onChange={(e) => {
              setDirty(true)
              setForm({ ...form, headline: e.target.value })
            }}
            placeholder="NTA releases JEE Main 2027 Session 1 city intimation slip"
            error={formErrors.headline}
          />

          <PwTextarea
            id="upd-desc"
            label="Short summary *"
            rows={3}
            value={form.description}
            onChange={(e) => {
              setDirty(true)
              setForm({ ...form, description: e.target.value })
            }}
            error={formErrors.description}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <PwSelect
              id="upd-cat"
              label="Category *"
              value={form.category}
              onChange={(e) => {
                setDirty(true)
                setForm({ ...form, category: e.target.value as EducationCategory })
              }}
            >
              {EDUCATION_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </PwSelect>

            <PwSelect
              id="upd-status"
              label="Publish Status"
              value={form.verification_status}
              onChange={(e) => {
                setDirty(true)
                setForm({
                  ...form,
                  verification_status: e.target.value as VerificationStatus,
                })
              }}
            >
              <option value="pending">Draft (Hidden from website)</option>
              <option value="approved">Approved (Publicly visible)</option>
              <option value="rejected">Rejected / Hidden</option>
            </PwSelect>

            <PwSelect
              id="upd-src-type"
              label="Source classification"
              value={form.source_type}
              onChange={(e) => {
                setDirty(true)
                setForm({ ...form, source_type: e.target.value as SourceType })
              }}
            >
              <option value="official">Official Authority</option>
              <option value="manual">Manual Pathway Notice</option>
              <option value="publisher">Education Publisher</option>
            </PwSelect>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PwInput
              id="upd-src"
              label="Source name *"
              value={form.source_name}
              onChange={(e) => {
                setDirty(true)
                setForm({ ...form, source_name: e.target.value })
              }}
              error={formErrors.source_name}
            />

            <PwInput
              id="upd-url"
              label="Original article / notice URL *"
              value={form.article_url}
              onChange={(e) => {
                setDirty(true)
                setForm({ ...form, article_url: e.target.value })
              }}
              placeholder="https://jeemain.nta.nic.in/..."
              error={formErrors.article_url}
            />

            <PwInput
              id="upd-pub"
              label="Publication date"
              type="date"
              value={form.published_at}
              onChange={(e) => {
                setDirty(true)
                setForm({ ...form, published_at: e.target.value })
              }}
            />

            <PwInput
              id="upd-exp"
              label="Expiry date"
              type="date"
              value={form.expires_at}
              onChange={(e) => {
                setDirty(true)
                setForm({ ...form, expires_at: e.target.value })
              }}
            />
          </div>

          <label className="flex items-center gap-2 text-[14px] text-[var(--pw-ink)] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={form.is_featured}
              onChange={(e) => {
                setDirty(true)
                setForm({ ...form, is_featured: e.target.checked })
              }}
              className="h-4 w-4 rounded-[4px] border border-[var(--pw-border)]"
            />
            Feature prominently on the homepage section
          </label>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-[var(--pw-border)]">
            <PwButton
              type="button"
              variant="secondary"
              onClick={() => {
                if (dirty && !window.confirm("You have unsaved changes. Discard them?")) return
                setDirty(false)
                setModalOpen(false)
              }}
            >
              Cancel
            </PwButton>
            <PwButton type="submit" variant="primary" loading={saving}>
              {saving ? "Saving..." : editingId ? "Save Changes" : "Save Announcement"}
            </PwButton>
          </div>
        </form>
      </PwModal>
    </div>
  )
}
