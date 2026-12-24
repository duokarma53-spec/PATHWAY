"use client"

import * as React from "react"
import {
  Check,
  X,
  Star,
  Plus,
  RefreshCw,
  ExternalLink,
  Trash2,
  Newspaper,
  ShieldCheck,
  Pencil,
  Search,
} from "lucide-react"
import { toast } from "sonner"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input, Textarea } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Modal } from "@/components/ui/modal"
import { Badge } from "@/components/ui/badge"
import { EmptyState } from "@/components/ui/empty-state"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  EDUCATION_CATEGORIES,
  type EducationCategory,
  type SourceType,
  type VerificationStatus,
} from "@/lib/news/constants"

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
  if (Number.isNaN(d.getTime())) return "-"
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  })
}

export function UpdatesClientView() {
  const [rows, setRows] = React.useState<NewsUpdateRow[]>([])
  const [syncStatus, setSyncStatus] = React.useState<SyncStatusRow | null>(null)
  const [loading, setLoading] = React.useState(true)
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
    is_featured: false,
  })

  const loadData = React.useCallback(async () => {
    setLoading(true)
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
        toast.error(error.message || "Could not load education updates (run SQL migration first)")
      } else if (items) {
        setRows(items as NewsUpdateRow[])
      }
      if (sync) setSyncStatus(sync as SyncStatusRow)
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
        toast.error(data.error || "Sync failed")
      } else {
        toast.success(
          `Synced ${data.feedsOk} feeds: ${data.inserted} new update(s), ${data.expiredRemoved} expired removed`
        )
        await loadData()
      }
    } catch {
      toast.error("Network error while running feed sync")
    } finally {
      setSyncing(false)
    }
  }

  const updateRowStatus = async (
    id: string,
    patch: Partial<Pick<NewsUpdateRow, "verification_status" | "is_featured">>
  ) => {
    const supabase = createClient()
    const { error } = await supabase.from("news_updates").update(patch).eq("id", id)
    if (error) {
      toast.error(error.message || "Failed to update status")
      return
    }
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))
    toast.success("Update saved")
  }

  const deleteRow = async (id: string) => {
    if (!window.confirm("Remove this update permanently?")) return
    const supabase = createClient()
    const { error } = await supabase.from("news_updates").delete().eq("id", id)
    if (error) {
      toast.error(error.message || "Failed to delete update")
      return
    }
    setRows((prev) => prev.filter((r) => r.id !== id))
    toast.success("Update removed")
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
      is_featured: false,
    })
    setModalOpen(true)
  }

  const openEditModal = (row: NewsUpdateRow) => {
    setEditingId(row.id)
    setFormErrors({})
    setDirty(false)
    setForm({
      headline: row.headline,
      description: row.description,
      category: row.category,
      source_name: row.source_name,
      source_type: row.source_type,
      article_url: row.article_url,
      published_at: row.published_at.slice(0, 10),
      expires_at: row.expires_at ? row.expires_at.slice(0, 10) : "",
      is_featured: row.is_featured,
    })
    setModalOpen(true)
  }

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (!form.headline.trim()) errs.headline = "Headline is required."
    if (!form.description.trim()) errs.description = "Summary is required."
    if (!form.source_name.trim()) errs.source_name = "Source name is required."
    if (!/^https?:\/\/.+/.test(form.article_url.trim()))
      errs.article_url = "Valid official or article URL starting with http(s):// is required."

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs)
      return
    }

    setSaving(true)
    try {
      const supabase = createClient()
      const payload = {
        headline: form.headline.trim(),
        description: form.description.trim(),
        category: form.category,
        source_name: form.source_name.trim(),
        source_type: form.source_type,
        article_url: form.article_url.trim(),
        published_at: new Date(`${form.published_at}T09:00:00+05:30`).toISOString(),
        expires_at: form.expires_at
          ? new Date(`${form.expires_at}T23:59:59+05:30`).toISOString()
          : null,
        is_featured: form.is_featured,
      }

      if (editingId) {
        const { error } = await supabase.from("news_updates").update(payload).eq("id", editingId)
        if (error) throw error
        toast.success("Announcement updated")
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
            verification_status: "approved",
          },
        ])
        if (error) throw error
        toast.success("Manual announcement published")
      }

      setModalOpen(false)
      setDirty(false)
      await loadData()
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to save update")
    } finally {
      setSaving(false)
    }
  }

  const nowMs = Date.now()
  const counts = {
    pending: rows.filter((r) => r.verification_status === "pending").length,
    approved: rows.filter((r) => r.verification_status === "approved").length,
    featured: rows.filter((r) => r.is_featured).length,
    rejected: rows.filter((r) => r.verification_status === "rejected").length,
    expired: rows.filter((r) => r.expires_at && new Date(r.expires_at).getTime() < nowMs).length,
  }

  const filtered = rows.filter((r) => {
    if (statusTab === "pending" && r.verification_status !== "pending") return false
    if (statusTab === "approved" && r.verification_status !== "approved") return false
    if (statusTab === "featured" && !r.is_featured) return false
    if (statusTab === "rejected" && r.verification_status !== "rejected") return false
    if (statusTab === "expired" && !(r.expires_at && new Date(r.expires_at).getTime() < nowMs))
      return false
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

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight text-[var(--ds-text)]">
            Education Updates
          </h1>
          <p className="text-[14px] text-[var(--ds-text-secondary)]">
            Review collected announcements, feature important notices, and manage the public news archive.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleSyncNow}
            disabled={syncing}
          >
            <RefreshCw className={`h-4 w-4 mr-1.5 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Syncing..." : "Sync Official Feeds"}
          </Button>
          <Button type="button" size="sm" onClick={openCreateModal}>
            <Plus className="h-4 w-4 mr-1.5" />
            Add Announcement
          </Button>
        </div>
      </div>

      {/* Genuine Sync Telemetry Strip */}
      <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-[12px] text-[var(--ds-text-secondary)] tabular-nums">
        <div className="flex flex-wrap items-center gap-4">
          <span>
            Last sync:{" "}
            <strong className="text-[var(--ds-text)] font-semibold">
              {formatIstDateTime(syncStatus?.last_synced_at ?? null)}
            </strong>
          </span>
          <span>
            Status:{" "}
            <strong className="text-[var(--ds-text)] font-semibold">
              {syncStatus?.last_status ?? "idle"}
            </strong>
          </span>
          <span>
            Fetched: <strong className="text-[var(--ds-text)]">{syncStatus?.articles_fetched ?? 0}</strong>
          </span>
          <span>
            New added: <strong className="text-[var(--ds-text)]">{syncStatus?.articles_inserted ?? 0}</strong>
          </span>
        </div>
        {syncStatus?.error_message && (
          <span className="text-[var(--ds-danger)] truncate max-w-md">
            {syncStatus.error_message}
          </span>
        )}
      </div>

      {/* Tabs + Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <Tabs value={statusTab} onValueChange={setStatusTab}>
          <TabsList className="flex-wrap">
            <TabsTrigger value="pending">Pending ({counts.pending})</TabsTrigger>
            <TabsTrigger value="approved">Approved ({counts.approved})</TabsTrigger>
            <TabsTrigger value="featured">Featured ({counts.featured})</TabsTrigger>
            <TabsTrigger value="rejected">Rejected ({counts.rejected})</TabsTrigger>
            <TabsTrigger value="expired">Expired ({counts.expired})</TabsTrigger>
            <TabsTrigger value="all">All ({rows.length})</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-[var(--ds-text-secondary)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search headline or source..."
              className="pl-9 w-full sm:w-60"
            />
          </div>
          <NativeSelect
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="sm:w-56"
          >
            <option value="All">All categories</option>
            {EDUCATION_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </NativeSelect>
        </div>
      </div>

      {loading ? (
        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-8 text-center text-[14px] text-[var(--ds-text-secondary)]">
          Loading education updates...
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Newspaper}
          title={rows.length === 0 ? "No education updates yet" : "No matching updates"}
          description={
            rows.length === 0
              ? "Click Sync Official Feeds to fetch announcements, or add an announcement manually."
              : "Try switching tabs or clearing your category/search filters."
          }
          actionLabel={rows.length === 0 ? "Sync Official Feeds" : "Reset Filters"}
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
        <div className="rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Headline & Summary</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Source & Trust</TableHead>
                <TableHead>Published</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="max-w-md align-top">
                    <div className="flex items-start gap-2">
                      {row.is_featured && (
                        <Star
                          className="h-4 w-4 text-[var(--ds-warning)] fill-[var(--ds-warning)] shrink-0 mt-0.5"
                          aria-label="Featured"
                        />
                      )}
                      <div className="min-w-0">
                        <a
                          href={row.article_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[14px] text-[var(--ds-text)] hover:text-[var(--ds-accent)] inline-flex items-center gap-1"
                        >
                          <span className="line-clamp-2">{row.headline}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60" />
                        </a>
                        <p className="text-[12px] text-[var(--ds-text-secondary)] mt-1 line-clamp-2">
                          {row.description}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="align-top whitespace-nowrap">
                    <Badge variant="outline">{row.category}</Badge>
                  </TableCell>
                  <TableCell className="align-top">
                    <div className="text-[13px] font-medium text-[var(--ds-text)]">
                      {row.source_name}
                    </div>
                    <div className="mt-1">
                      {row.source_type === "official" ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ds-success)]">
                          <ShieldCheck className="h-3.5 w-3.5" /> Official source
                        </span>
                      ) : row.source_type === "manual" ? (
                        <span className="text-[11px] font-medium text-[var(--ds-accent)]">
                          Manual notice
                        </span>
                      ) : (
                        <span className="text-[11px] text-[var(--ds-text-secondary)]">
                          Third-party publisher
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="align-top whitespace-nowrap text-[13px] tabular-nums">
                    {formatDateOnly(row.published_at)}
                  </TableCell>
                  <TableCell className="align-top whitespace-nowrap text-[13px] tabular-nums text-[var(--ds-text-secondary)]">
                    {formatDateOnly(row.expires_at)}
                  </TableCell>
                  <TableCell className="align-top text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      {row.verification_status !== "approved" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => updateRowStatus(row.id, { verification_status: "approved" })}
                          title="Approve for public site"
                        >
                          <Check className="h-3.5 w-3.5 text-[var(--ds-success)]" />
                        </Button>
                      )}
                      {row.verification_status !== "rejected" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            updateRowStatus(row.id, {
                              verification_status: "rejected",
                              is_featured: false,
                            })
                          }
                          title="Reject / unpublish"
                        >
                          <X className="h-3.5 w-3.5 text-[var(--ds-danger)]" />
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant={row.is_featured ? "default" : "outline"}
                        onClick={() => updateRowStatus(row.id, { is_featured: !row.is_featured })}
                        title={row.is_featured ? "Unfeature" : "Feature on homepage"}
                      >
                        <Star className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openEditModal(row)}
                        title="Edit details"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => deleteRow(row.id)}
                        title="Delete permanently"
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--ds-danger)]" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editingId ? "Edit Education Update" : "Add Official Announcement"}
        description="Published items with an active expiry date appear immediately on the public website."
        dirty={dirty}
      >
        <form onSubmit={handleSaveModal} className="space-y-3">
          <div>
            <Label htmlFor="upd-headline">Headline</Label>
            <Input
              id="upd-headline"
              value={form.headline}
              onChange={(e) => {
                setDirty(true)
                setForm({ ...form, headline: e.target.value })
              }}
              placeholder="NTA releases JEE Main 2027 Session 1 city intimation slip"
            />
            {formErrors.headline && (
              <p className="text-[12px] text-[var(--ds-danger)] mt-1">{formErrors.headline}</p>
            )}
          </div>

          <div>
            <Label htmlFor="upd-desc">Short summary</Label>
            <Textarea
              id="upd-desc"
              rows={3}
              value={form.description}
              onChange={(e) => {
                setDirty(true)
                setForm({ ...form, description: e.target.value })
              }}
            />
            {formErrors.description && (
              <p className="text-[12px] text-[var(--ds-danger)] mt-1">{formErrors.description}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="upd-cat">Category</Label>
              <NativeSelect
                id="upd-cat"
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
              </NativeSelect>
            </div>

            <div>
              <Label htmlFor="upd-src-type">Source classification</Label>
              <NativeSelect
                id="upd-src-type"
                value={form.source_type}
                onChange={(e) => {
                  setDirty(true)
                  setForm({ ...form, source_type: e.target.value as SourceType })
                }}
              >
                <option value="official">Official Authority</option>
                <option value="manual">Manual Pathway Notice</option>
                <option value="publisher">Education Publisher</option>
              </NativeSelect>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="upd-src">Source name</Label>
              <Input
                id="upd-src"
                value={form.source_name}
                onChange={(e) => {
                  setDirty(true)
                  setForm({ ...form, source_name: e.target.value })
                }}
              />
              {formErrors.source_name && (
                <p className="text-[12px] text-[var(--ds-danger)] mt-1">{formErrors.source_name}</p>
              )}
            </div>

            <div>
              <Label htmlFor="upd-url">Original article / notice URL</Label>
              <Input
                id="upd-url"
                value={form.article_url}
                onChange={(e) => {
                  setDirty(true)
                  setForm({ ...form, article_url: e.target.value })
                }}
                placeholder="https://jeemain.nta.nic.in/..."
              />
              {formErrors.article_url && (
                <p className="text-[12px] text-[var(--ds-danger)] mt-1">{formErrors.article_url}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="upd-pub">Publication date</Label>
              <Input
                id="upd-pub"
                type="date"
                value={form.published_at}
                onChange={(e) => {
                  setDirty(true)
                  setForm({ ...form, published_at: e.target.value })
                }}
              />
            </div>

            <div>
              <Label htmlFor="upd-exp">Expiry date</Label>
              <Input
                id="upd-exp"
                type="date"
                value={form.expires_at}
                onChange={(e) => {
                  setDirty(true)
                  setForm({ ...form, expires_at: e.target.value })
                }}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-[14px] text-[var(--ds-text)] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={form.is_featured}
              onChange={(e) => {
                setDirty(true)
                setForm({ ...form, is_featured: e.target.checked })
              }}
              className="h-4 w-4 rounded-[4px] border border-[var(--ds-border)]"
            />
            Feature prominently on the homepage section
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--ds-border)]">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : editingId ? "Save Changes" : "Publish Announcement"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
