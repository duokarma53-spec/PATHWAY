"use client"

import * as React from "react"
import {
  CheckCircle2,
  Edit2,
  Eye,
  EyeOff,
  HelpCircle,
  Layers,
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

interface FaqItem {
  id: string
  question: string
  answer: string
  category: string | null
  display_order: number
  is_published: boolean
}

export default function FaqsPage() {
  const [faqs, setFaqs] = React.useState<FaqItem[]>([])
  const [loading, setLoading] = React.useState(true)
  const [fetchError, setFetchError] = React.useState<string | null>(null)
  const [refreshing, setRefreshing] = React.useState(false)

  const [search, setSearch] = React.useState("")
  const [categoryFilter, setCategoryFilter] = React.useState("ALL")
  const [statusFilter, setStatusFilter] = React.useState<"ALL" | "PUBLISHED" | "DRAFT">("ALL")

  // Create / Edit Modal state
  const [isModalOpen, setIsModalOpen] = React.useState(false)
  const [editingFaq, setEditingFaq] = React.useState<FaqItem | null>(null)
  const [question, setQuestion] = React.useState("")
  const [answer, setAnswer] = React.useState("")
  const [category, setCategory] = React.useState("")
  const [displayOrder, setDisplayOrder] = React.useState("0")
  const [isPublished, setIsPublished] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [formErrors, setFormErrors] = React.useState<{
    question?: string
    answer?: string
    category?: string
  }>({})

  // Delete Confirmation Modal state
  const [deleteTarget, setDeleteTarget] = React.useState<FaqItem | null>(null)
  const [deleting, setDeleting] = React.useState(false)

  const fetchFaqs = React.useCallback(async () => {
    setFetchError(null)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("faqs")
        .select("*")
        .order("display_order", { ascending: true })

      if (error) {
        setFetchError(toFriendlyErrorMessage(error, "Unable to load FAQs right now."))
        return
      }
      setFaqs((data as FaqItem[]) || [])
    } catch (err) {
      setFetchError(toFriendlyErrorMessage(err, "Unable to load FAQs right now."))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  React.useEffect(() => {
    fetchFaqs()
  }, [fetchFaqs])

  const openCreateModal = () => {
    setEditingFaq(null)
    setQuestion("")
    setAnswer("")
    setCategory("")
    setDisplayOrder(String(faqs.length + 1))
    setIsPublished(true)
    setFormErrors({})
    setIsModalOpen(true)
  }

  const openEditModal = (faq: FaqItem) => {
    setEditingFaq(faq)
    setQuestion(faq.question)
    setAnswer(faq.answer)
    setCategory(faq.category || "")
    setDisplayOrder(String(faq.display_order ?? 0))
    setIsPublished(Boolean(faq.is_published))
    setFormErrors({})
    setIsModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors: { question?: string; answer?: string; category?: string } = {}
    if (!question.trim()) nextErrors.question = "Enter the FAQ question."
    if (!answer.trim()) nextErrors.answer = "Enter the FAQ answer."
    if (!category.trim()) nextErrors.category = "Specify a category (e.g. Admissions, Visa)."

    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors)
      return
    }

    setSaving(true)
    setFormErrors({})
    try {
      const supabase = createClient()
      const parsedOrder = Number.parseInt(displayOrder, 10)
      const payload = {
        question: question.trim(),
        answer: answer.trim(),
        category: category.trim(),
        display_order: Number.isFinite(parsedOrder) ? parsedOrder : 0,
        is_published: isPublished,
        updated_at: new Date().toISOString(),
      }

      if (editingFaq) {
        const { error } = await supabase.from("faqs").update(payload).eq("id", editingFaq.id)
        if (error) throw error
        pwToast.success("FAQ updated")
      } else {
        const { error } = await supabase.from("faqs").insert(payload)
        if (error) throw error
        pwToast.success("FAQ created")
      }

      setIsModalOpen(false)
      await fetchFaqs()
    } catch (err) {
      pwToast.error(toFriendlyErrorMessage(err, "Could not save FAQ. Please check permissions and try again."))
    } finally {
      setSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const supabase = createClient()
      const { error } = await supabase.from("faqs").delete().eq("id", deleteTarget.id)
      if (error) throw error
      pwToast.success("FAQ deleted")
      setDeleteTarget(null)
      await fetchFaqs()
    } catch (err) {
      pwToast.error(toFriendlyErrorMessage(err, "Could not delete FAQ."))
    } finally {
      setDeleting(false)
    }
  }

  const togglePublish = async (faq: FaqItem) => {
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("faqs")
        .update({ is_published: !faq.is_published, updated_at: new Date().toISOString() })
        .eq("id", faq.id)
      if (error) throw error
      pwToast.success(faq.is_published ? "Moved FAQ to draft" : "Published FAQ")
      await fetchFaqs()
    } catch (err) {
      pwToast.error(toFriendlyErrorMessage(err, "Could not update publish status."))
    }
  }

  const categories = React.useMemo(() => {
    const set = new Set<string>()
    faqs.forEach((f) => {
      if (f.category?.trim()) set.add(f.category.trim())
    })
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [faqs])

  const filteredFaqs = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return faqs.filter((f) => {
      const matchesSearch =
        !q ||
        f.question.toLowerCase().includes(q) ||
        f.answer.toLowerCase().includes(q) ||
        (f.category || "").toLowerCase().includes(q)
      const matchesCategory = categoryFilter === "ALL" || (f.category || "") === categoryFilter
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "PUBLISHED" && f.is_published) ||
        (statusFilter === "DRAFT" && !f.is_published)
      return matchesSearch && matchesCategory && matchesStatus
    })
  }, [faqs, search, categoryFilter, statusFilter])

  const publishedCount = React.useMemo(() => faqs.filter((f) => f.is_published).length, [faqs])
  const draftCount = faqs.length - publishedCount

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)] leading-tight">
            FAQs Manager
          </h1>
          <p className="text-[13.5px] text-[var(--pw-ink-secondary)] mt-1">
            Manage frequently asked questions displayed on the public consultancy website.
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
              fetchFaqs()
            }}
          >
            <RefreshCw className="h-4 w-4" /> Refresh
          </PwButton>
          <PwButton type="button" variant="primary" size="sm" onClick={openCreateModal}>
            <Plus className="h-4 w-4" /> Add FAQ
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
          <PwStatCard title="Total FAQs" value={faqs.length} subtitle="Stored entries" icon={HelpCircle} />
          <PwStatCard title="Published" value={publishedCount} subtitle="Live on website" icon={CheckCircle2} />
          <PwStatCard title="Drafts" value={draftCount} subtitle="Hidden from public" icon={EyeOff} />
          <PwStatCard title="Categories" value={categories.length} subtitle="Distinct topics" icon={Layers} />
        </div>
      )}

      {/* Filter Bar */}
      <div className="pw-liquid-card-opaque pw-liquid-no-lift p-4">
        <span className="pw-liquid-sheen" aria-hidden="true" />
        <div className="relative z-[3] flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex-1 min-w-0">
            <PwInput
              aria-label="Search FAQs"
              placeholder="Search questions, answers, or categories..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-full sm:w-44">
              <PwSelect
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="ALL">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </PwSelect>
            </div>
            <div className="w-full sm:w-40">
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
            {(search !== "" || categoryFilter !== "ALL" || statusFilter !== "ALL") && (
              <PwButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("")
                  setCategoryFilter("ALL")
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
        <PwTableSkeleton rows={6} columns={5} />
      ) : fetchError ? (
        <PwErrorState title="Could not load FAQs" message={fetchError} onRetry={fetchFaqs} />
      ) : faqs.length === 0 ? (
        <PwEmptyState
          icon={HelpCircle}
          title="No FAQs configured yet"
          description="Add your first frequently asked question to publish verified guidance on the website."
          actionLabel="Add FAQ"
          onAction={openCreateModal}
        />
      ) : filteredFaqs.length === 0 ? (
        <PwEmptyState
          icon={Search}
          title="No matching FAQs"
          description="Adjust your search term or selected category and status filters."
          actionLabel="Clear filters"
          onAction={() => {
            setSearch("")
            setCategoryFilter("ALL")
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
                  <th className="py-3 px-4">Question &amp; Answer</th>
                  <th className="py-3 px-4 w-40">Category</th>
                  <th className="py-3 px-4 w-32">Status</th>
                  <th className="py-3 px-4 w-36 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(246,215,176,0.1)] text-[13.5px]">
                {filteredFaqs.map((faq) => (
                  <tr key={faq.id} className="hover:bg-[rgba(246,215,176,0.06)] transition-colors">
                    <td className="py-3.5 px-4 tabular-nums font-medium text-[var(--pw-ink-secondary)]">
                      #{faq.display_order}
                    </td>
                    <td className="py-3.5 px-4 max-w-xl">
                      <div className="font-semibold text-[var(--pw-ink)]">{faq.question}</div>
                      <div className="text-[12.5px] text-[var(--pw-ink-secondary)] mt-0.5 line-clamp-2">
                        {faq.answer}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <PwStatusBadge status={faq.category || "Uncategorized"} tone="neutral" />
                    </td>
                    <td className="py-3.5 px-4">
                      <PwStatusBadge
                        status={faq.is_published ? "Published" : "Draft"}
                        tone={faq.is_published ? "success" : "warning"}
                      />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <PwButton
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => togglePublish(faq)}
                          aria-label={faq.is_published ? "Hide FAQ from website" : "Publish FAQ"}
                          title={faq.is_published ? "Move to Draft" : "Publish"}
                        >
                          {faq.is_published ? (
                            <EyeOff className="h-4 w-4 text-[var(--pw-ink-secondary)]" />
                          ) : (
                            <Eye className="h-4 w-4 text-[var(--pw-success)]" />
                          )}
                        </PwButton>
                        <PwButton
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditModal(faq)}
                          aria-label="Edit FAQ"
                          title="Edit"
                        >
                          <Edit2 className="h-4 w-4 text-[var(--pw-ink-secondary)]" />
                        </PwButton>
                        <PwButton
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteTarget(faq)}
                          aria-label="Delete FAQ"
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
        title={editingFaq ? "Edit FAQ" : "Add FAQ"}
        description="Configure the question, verified answer, display order, and publish visibility."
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
            <PwButton type="submit" form="faq-form" variant="primary" size="sm" loading={saving}>
              {editingFaq ? "Save Changes" : "Create FAQ"}
            </PwButton>
          </div>
        }
      >
        <form id="faq-form" onSubmit={handleSave} className="space-y-4">
          <PwInput
            label="Question"
            required
            placeholder="e.g. What documents are needed for a UK student visa?"
            value={question}
            onChange={(e) => {
              setQuestion(e.target.value)
              if (formErrors.question) setFormErrors((p) => ({ ...p, question: undefined }))
            }}
            error={formErrors.question}
          />
          <PwTextarea
            label="Answer"
            required
            rows={4}
            placeholder="Write a clear, accurate response for prospective students..."
            value={answer}
            onChange={(e) => {
              setAnswer(e.target.value)
              if (formErrors.answer) setFormErrors((p) => ({ ...p, answer: undefined }))
            }}
            error={formErrors.answer}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PwInput
              label="Category"
              required
              placeholder="e.g. Admissions, Visa, General"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value)
                if (formErrors.category) setFormErrors((p) => ({ ...p, category: undefined }))
              }}
              error={formErrors.category}
            />
            <PwInput
              label="Display Order"
              type="number"
              min={0}
              value={displayOrder}
              onChange={(e) => setDisplayOrder(e.target.value)}
            />
          </div>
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
        title="Delete FAQ"
        description="This permanently removes the FAQ entry from the website database."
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
              Delete FAQ
            </PwButton>
          </div>
        }
      >
        <p className="text-[13.5px] text-[var(--pw-ink)] leading-relaxed">
          Are you sure you want to delete{" "}
          <span className="font-semibold">&ldquo;{deleteTarget?.question}&rdquo;</span>?
        </p>
      </PwModal>
    </div>
  )
}
