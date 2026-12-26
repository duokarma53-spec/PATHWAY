"use client"

import * as React from "react"
import {
  Briefcase,
  CheckCircle2,
  Edit2,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error"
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
  PwTextarea,
  pwToast,
} from "@/components/design-system"

interface ServiceItem {
  id: string
  title: string
  slug: string
  description: string | null
  order_num: number
  is_published: boolean
  created_at?: string
  updated_at?: string
}

function toSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
}

export default function ServicesPage() {
  const [services, setServices] = React.useState<ServiceItem[]>([])
  const [loading, setLoading] = React.useState(true)
  const [fetchError, setFetchError] = React.useState<string | null>(null)
  const [refreshing, setRefreshing] = React.useState(false)

  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState<"ALL" | "PUBLISHED" | "DRAFT">("ALL")

  // Create / Edit Modal state
  const [isModalOpen, setIsModalOpen] = React.useState(false)
  const [editingService, setEditingService] = React.useState<ServiceItem | null>(null)
  const [title, setTitle] = React.useState("")
  const [slug, setSlug] = React.useState("")
  const [slugManuallyEdited, setSlugManuallyEdited] = React.useState(false)
  const [description, setDescription] = React.useState("")
  const [orderNum, setOrderNum] = React.useState("0")
  const [isPublished, setIsPublished] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [formErrors, setFormErrors] = React.useState<{
    title?: string
    slug?: string
    description?: string
  }>({})

  // Delete Confirmation Modal state
  const [deleteTarget, setDeleteTarget] = React.useState<ServiceItem | null>(null)
  const [deleting, setDeleting] = React.useState(false)

  const fetchServices = React.useCallback(async () => {
    setFetchError(null)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("services")
        .select("*")
        .order("order_num", { ascending: true })

      if (error) {
        setFetchError(toFriendlyErrorMessage(error, "Unable to load services right now."))
        return
      }
      setServices((data as ServiceItem[]) || [])
    } catch (err) {
      setFetchError(toFriendlyErrorMessage(err, "Unable to load services right now."))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  React.useEffect(() => {
    fetchServices()
  }, [fetchServices])

  const openCreateModal = () => {
    setEditingService(null)
    setTitle("")
    setSlug("")
    setSlugManuallyEdited(false)
    setDescription("")
    setOrderNum(String(services.length + 1))
    setIsPublished(true)
    setFormErrors({})
    setIsModalOpen(true)
  }

  const openEditModal = (svc: ServiceItem) => {
    setEditingService(svc)
    setTitle(svc.title)
    setSlug(svc.slug)
    setSlugManuallyEdited(true)
    setDescription(svc.description || "")
    setOrderNum(String(svc.order_num ?? 0))
    setIsPublished(Boolean(svc.is_published))
    setFormErrors({})
    setIsModalOpen(true)
  }

  const handleTitleChange = (val: string) => {
    setTitle(val)
    if (formErrors.title) setFormErrors((p) => ({ ...p, title: undefined }))
    if (!editingService && !slugManuallyEdited) {
      setSlug(toSlug(val))
    }
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanSlug = toSlug(slug || title)
    const nextErrors: { title?: string; slug?: string; description?: string } = {}

    if (!title.trim()) nextErrors.title = "Enter a service title."
    if (!cleanSlug) nextErrors.slug = "Enter a valid URL slug."
    if (!description.trim()) nextErrors.description = "Enter a concise service description."

    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors)
      return
    }

    setSaving(true)
    setFormErrors({})
    try {
      const supabase = createClient()
      const parsedOrder = Number.parseInt(orderNum, 10)
      const payload = {
        title: title.trim(),
        slug: cleanSlug,
        description: description.trim(),
        order_num: Number.isFinite(parsedOrder) ? parsedOrder : 0,
        is_published: isPublished,
        updated_at: new Date().toISOString(),
      }

      if (editingService) {
        const { error } = await supabase
          .from("services")
          .update(payload)
          .eq("id", editingService.id)
        if (error) throw error
        pwToast.success("Service updated")
      } else {
        const { error } = await supabase.from("services").insert(payload)
        if (error) throw error
        pwToast.success("Service added")
      }

      setIsModalOpen(false)
      await fetchServices()
    } catch (err) {
      pwToast.error(
        toFriendlyErrorMessage(err, "Could not save service. Ensure the slug is unique and try again.")
      )
    } finally {
      setSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const supabase = createClient()
      const { error } = await supabase.from("services").delete().eq("id", deleteTarget.id)
      if (error) throw error
      pwToast.success("Service deleted")
      setDeleteTarget(null)
      await fetchServices()
    } catch (err) {
      pwToast.error(toFriendlyErrorMessage(err, "Could not delete service."))
    } finally {
      setDeleting(false)
    }
  }

  const togglePublish = async (svc: ServiceItem) => {
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("services")
        .update({ is_published: !svc.is_published, updated_at: new Date().toISOString() })
        .eq("id", svc.id)
      if (error) throw error
      pwToast.success(svc.is_published ? "Moved service to draft" : "Published service")
      await fetchServices()
    } catch (err) {
      pwToast.error(toFriendlyErrorMessage(err, "Could not update publish status."))
    }
  }

  const filteredServices = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return services.filter((s) => {
      const matchesSearch =
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        (s.description || "").toLowerCase().includes(q)
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "PUBLISHED" && s.is_published) ||
        (statusFilter === "DRAFT" && !s.is_published)
      return matchesSearch && matchesStatus
    })
  }, [services, search, statusFilter])

  const publishedCount = React.useMemo(
    () => services.filter((s) => s.is_published).length,
    [services]
  )
  const draftCount = services.length - publishedCount

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)] leading-tight">
            Services CMS
          </h1>
          <p className="text-[13.5px] text-[var(--pw-ink-secondary)] mt-1">
            Configure consultancy service offerings displayed across the public website.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <PwButton
            type="button"
            variant="secondary"
            size="sm"
            loading={refreshing}
            onClick={() => {
              setRefreshing(true)
              fetchServices()
            }}
          >
            <RefreshCw className="h-4 w-4" /> Refresh
          </PwButton>
          <PwButton type="button" variant="primary" size="sm" onClick={openCreateModal}>
            <Plus className="h-4 w-4" /> Add Service
          </PwButton>
        </div>
      </div>

      {/* KPIs */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <PwStatCardSkeleton />
          <PwStatCardSkeleton />
          <PwStatCardSkeleton />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <PwStatCard title="Total Services" value={services.length} subtitle="Configured records" icon={Briefcase} />
          <PwStatCard title="Published" value={publishedCount} subtitle="Live on website" icon={CheckCircle2} />
          <PwStatCard title="Drafts" value={draftCount} subtitle="Hidden from public" icon={EyeOff} />
        </div>
      )}

      {/* Filter Bar */}
      <div className="pw-liquid-card-opaque pw-liquid-no-lift p-4">
        <span className="pw-liquid-sheen" aria-hidden="true" />
        <div className="relative z-[3] flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex-1 min-w-0">
            <PwInput
              aria-label="Search services"
              placeholder="Search by title, slug, or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>
          <div className="flex items-center gap-2">
            <div className="w-full sm:w-44">
              <PwSelect
                aria-label="Filter by publish status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as "ALL" | "PUBLISHED" | "DRAFT")}
              >
                <option value="ALL">All Statuses</option>
                <option value="PUBLISHED">Published</option>
                <option value="DRAFT">Draft</option>
              </PwSelect>
            </div>
            {(search !== "" || statusFilter !== "ALL") && (
              <PwButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("")
                  setStatusFilter("ALL")
                }}
              >
                Clear filters
              </PwButton>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <PwTableSkeleton rows={5} columns={5} />
      ) : fetchError ? (
        <PwErrorState title="Could not load services" message={fetchError} onRetry={fetchServices} />
      ) : services.length === 0 ? (
        <PwEmptyState
          icon={Briefcase}
          title="No services configured yet"
          description="Add a consultancy service to present structured offerings on the public website."
          actionLabel="Add Service"
          onAction={openCreateModal}
        />
      ) : filteredServices.length === 0 ? (
        <PwEmptyState
          icon={Search}
          title="No matching services"
          description="Try another search query or reset the status filter."
          actionLabel="Clear filters"
          onAction={() => {
            setSearch("")
            setStatusFilter("ALL")
          }}
        />
      ) : (
        <div className="pw-liquid-card-opaque pw-liquid-no-lift overflow-hidden">
          <span className="pw-liquid-sheen" aria-hidden="true" />
          <div className="relative z-[3]">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[rgba(246,215,176,0.14)] bg-[rgba(20,13,10,0.52)] text-[11px] font-semibold uppercase tracking-wider text-[#C9B5A6]">
                  <th className="py-3 px-4 w-20">Order</th>
                  <th className="py-3 px-4">Service Title &amp; Description</th>
                  <th className="py-3 px-4 w-48">Slug</th>
                  <th className="py-3 px-4 w-32">Status</th>
                  <th className="py-3 px-4 w-36 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(246,215,176,0.1)] text-[13.5px]">
                {filteredServices.map((svc) => (
                  <tr key={svc.id} className="hover:bg-[rgba(246,215,176,0.06)] transition-colors">
                    <td className="py-3.5 px-4 tabular-nums font-medium text-[var(--pw-ink-secondary)]">
                      #{svc.order_num}
                    </td>
                    <td className="py-3.5 px-4 max-w-xl">
                      <div className="font-semibold text-[var(--pw-ink)]">{svc.title}</div>
                      {svc.description && (
                        <div className="text-[12.5px] text-[var(--pw-ink-secondary)] mt-0.5 line-clamp-2">
                          {svc.description}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <code className="inline-block rounded-[8px] border border-[var(--pw-border)] bg-[var(--pw-surface-subtle)] px-2 py-0.5 text-[12px] text-[var(--pw-ink-secondary)]">
                        /{svc.slug}
                      </code>
                    </td>
                    <td className="py-3.5 px-4">
                      <PwStatusBadge
                        status={svc.is_published ? "Published" : "Draft"}
                        tone={svc.is_published ? "success" : "warning"}
                      />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <PwButton
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => togglePublish(svc)}
                          aria-label={svc.is_published ? "Hide service from website" : "Publish service"}
                          title={svc.is_published ? "Move to Draft" : "Publish"}
                        >
                          {svc.is_published ? (
                            <EyeOff className="h-4 w-4 text-[var(--pw-ink-secondary)]" />
                          ) : (
                            <Eye className="h-4 w-4 text-[var(--pw-success)]" />
                          )}
                        </PwButton>
                        <PwButton
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditModal(svc)}
                          aria-label="Edit service"
                          title="Edit"
                        >
                          <Edit2 className="h-4 w-4 text-[var(--pw-ink-secondary)]" />
                        </PwButton>
                        <PwButton
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteTarget(svc)}
                          aria-label="Delete service"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4 text-[var(--pw-danger)]" />
                        </PwButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      <PwModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        title={editingService ? "Edit Service" : "Add Service"}
        description="Maintain accurate service descriptions and display ordering."
        size="lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <PwButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsModalOpen(false)}
              disabled={saving}
            >
              Cancel
            </PwButton>
            <PwButton type="submit" form="service-form" variant="primary" size="sm" loading={saving}>
              {editingService ? "Save Changes" : "Create Service"}
            </PwButton>
          </div>
        }
      >
        <form id="service-form" onSubmit={handleSave} className="space-y-4">
          <PwInput
            label="Service Title"
            required
            placeholder="e.g. Visa Assistance"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            error={formErrors.title}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PwInput
              label="URL Slug"
              required
              placeholder="e.g. visa-assistance"
              value={slug}
              onChange={(e) => {
                setSlugManuallyEdited(true)
                setSlug(e.target.value)
                if (formErrors.slug) setFormErrors((p) => ({ ...p, slug: undefined }))
              }}
              error={formErrors.slug}
            />
            <PwInput
              label="Display Order"
              type="number"
              min={0}
              value={orderNum}
              onChange={(e) => setOrderNum(e.target.value)}
            />
          </div>
          <PwTextarea
            label="Description"
            required
            rows={4}
            placeholder="Explain how Pathway guides applicants through this service..."
            value={description}
            onChange={(e) => {
              setDescription(e.target.value)
              if (formErrors.description) setFormErrors((p) => ({ ...p, description: undefined }))
            }}
            error={formErrors.description}
          />
          <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="h-4 w-4 rounded border-[var(--pw-border-strong)] accent-[var(--pw-orange)]"
            />
            <span className="text-[13.5px] font-medium text-[var(--pw-ink)]">
              Publish live on website
            </span>
          </label>
        </form>
      </PwModal>

      {/* Delete Confirmation Modal */}
      <PwModal
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null)
        }}
        title="Delete Service"
        description="This permanently removes the service entry from the database."
        size="sm"
        footer={
          <div className="flex items-center justify-end gap-2">
            <PwButton
              type="button"
              variant="secondary"
              size="sm"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </PwButton>
            <PwButton
              type="button"
              variant="danger"
              size="sm"
              loading={deleting}
              onClick={handleConfirmDelete}
            >
              Delete Service
            </PwButton>
          </div>
        }
      >
        <p className="text-[13.5px] text-[var(--pw-ink)] leading-relaxed">
          Are you sure you want to delete{" "}
          <span className="font-semibold">&ldquo;{deleteTarget?.title}&rdquo;</span>?
        </p>
      </PwModal>
    </div>
  )
}
