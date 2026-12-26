"use client"

import * as React from "react"
import {
  Award,
  CheckCircle2,
  Edit2,
  Eye,
  EyeOff,
  Globe,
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

interface SuccessStoryItem {
  id: string
  student_name: string
  university: string
  country: string
  course: string | null
  quote: string
  display_order: number
  is_published: boolean
}

export default function SuccessStoriesPage() {
  const [stories, setStories] = React.useState<SuccessStoryItem[]>([])
  const [loading, setLoading] = React.useState(true)
  const [fetchError, setFetchError] = React.useState<string | null>(null)
  const [refreshing, setRefreshing] = React.useState(false)

  const [search, setSearch] = React.useState("")
  const [countryFilter, setCountryFilter] = React.useState("ALL")
  const [statusFilter, setStatusFilter] = React.useState<"ALL" | "PUBLISHED" | "DRAFT">("ALL")

  // Create / Edit Modal state
  const [isModalOpen, setIsModalOpen] = React.useState(false)
  const [editingStory, setEditingStory] = React.useState<SuccessStoryItem | null>(null)
  const [studentName, setStudentName] = React.useState("")
  const [university, setUniversity] = React.useState("")
  const [country, setCountry] = React.useState("")
  const [course, setCourse] = React.useState("")
  const [quote, setQuote] = React.useState("")
  const [displayOrder, setDisplayOrder] = React.useState("0")
  const [isPublished, setIsPublished] = React.useState(true)
  const [saving, setSaving] = React.useState(false)
  const [formErrors, setFormErrors] = React.useState<{
    studentName?: string
    university?: string
    country?: string
    quote?: string
  }>({})

  // Delete Confirmation Modal state
  const [deleteTarget, setDeleteTarget] = React.useState<SuccessStoryItem | null>(null)
  const [deleting, setDeleting] = React.useState(false)

  const fetchStories = React.useCallback(async () => {
    setFetchError(null)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("success_stories")
        .select("*")
        .order("display_order", { ascending: true })

      if (error) {
        setFetchError(toFriendlyErrorMessage(error, "Unable to load student stories right now."))
        return
      }
      setStories((data as SuccessStoryItem[]) || [])
    } catch (err) {
      setFetchError(toFriendlyErrorMessage(err, "Unable to load student stories right now."))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  React.useEffect(() => {
    fetchStories()
  }, [fetchStories])

  const openCreateModal = () => {
    setEditingStory(null)
    setStudentName("")
    setUniversity("")
    setCountry("")
    setCourse("")
    setQuote("")
    setDisplayOrder(String(stories.length + 1))
    setIsPublished(true)
    setFormErrors({})
    setIsModalOpen(true)
  }

  const openEditModal = (story: SuccessStoryItem) => {
    setEditingStory(story)
    setStudentName(story.student_name)
    setUniversity(story.university)
    setCountry(story.country)
    setCourse(story.course || "")
    setQuote(story.quote)
    setDisplayOrder(String(story.display_order ?? 0))
    setIsPublished(Boolean(story.is_published))
    setFormErrors({})
    setIsModalOpen(true)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors: {
      studentName?: string
      university?: string
      country?: string
      quote?: string
    } = {}

    if (!studentName.trim()) nextErrors.studentName = "Enter the verified student name."
    if (!university.trim()) nextErrors.university = "Enter the admitted university name."
    if (!country.trim()) nextErrors.country = "Enter the destination country."
    if (!quote.trim()) nextErrors.quote = "Enter the approved testimonial quote."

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
        student_name: studentName.trim(),
        university: university.trim(),
        country: country.trim(),
        course: course.trim() || null,
        quote: quote.trim(),
        display_order: Number.isFinite(parsedOrder) ? parsedOrder : 0,
        is_published: isPublished,
        updated_at: new Date().toISOString(),
      }

      if (editingStory) {
        const { error } = await supabase
          .from("success_stories")
          .update(payload)
          .eq("id", editingStory.id)
        if (error) throw error
        pwToast.success("Success story updated")
      } else {
        const { error } = await supabase.from("success_stories").insert(payload)
        if (error) throw error
        pwToast.success("Success story added")
      }

      setIsModalOpen(false)
      await fetchStories()
    } catch (err) {
      pwToast.error(toFriendlyErrorMessage(err, "Could not save success story."))
    } finally {
      setSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const supabase = createClient()
      const { error } = await supabase.from("success_stories").delete().eq("id", deleteTarget.id)
      if (error) throw error
      pwToast.success("Success story deleted")
      setDeleteTarget(null)
      await fetchStories()
    } catch (err) {
      pwToast.error(toFriendlyErrorMessage(err, "Could not delete success story."))
    } finally {
      setDeleting(false)
    }
  }

  const togglePublish = async (story: SuccessStoryItem) => {
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("success_stories")
        .update({ is_published: !story.is_published, updated_at: new Date().toISOString() })
        .eq("id", story.id)
      if (error) throw error
      pwToast.success(story.is_published ? "Moved story to draft" : "Published story")
      await fetchStories()
    } catch (err) {
      pwToast.error(toFriendlyErrorMessage(err, "Could not update publish status."))
    }
  }

  const countries = React.useMemo(() => {
    const set = new Set<string>()
    stories.forEach((s) => {
      if (s.country?.trim()) set.add(s.country.trim())
    })
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [stories])

  const filteredStories = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return stories.filter((s) => {
      const matchesSearch =
        !q ||
        s.student_name.toLowerCase().includes(q) ||
        s.university.toLowerCase().includes(q) ||
        s.country.toLowerCase().includes(q) ||
        (s.course || "").toLowerCase().includes(q) ||
        s.quote.toLowerCase().includes(q)
      const matchesCountry = countryFilter === "ALL" || s.country === countryFilter
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "PUBLISHED" && s.is_published) ||
        (statusFilter === "DRAFT" && !s.is_published)
      return matchesSearch && matchesCountry && matchesStatus
    })
  }, [stories, search, countryFilter, statusFilter])

  const publishedCount = React.useMemo(
    () => stories.filter((s) => s.is_published).length,
    [stories]
  )
  const draftCount = stories.length - publishedCount

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)] leading-tight">
            Success Stories
          </h1>
          <p className="text-[13.5px] text-[var(--pw-ink-secondary)] mt-1">
            Publish only verified student testimonials and university admissions approved by the student.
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
              fetchStories()
            }}
          >
            <RefreshCw className="h-4 w-4" /> Refresh
          </PwButton>
          <PwButton type="button" variant="primary" size="sm" onClick={openCreateModal}>
            <Plus className="h-4 w-4" /> Add Story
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
          <PwStatCard title="Total Stories" value={stories.length} subtitle="Stored records" icon={Award} />
          <PwStatCard title="Published" value={publishedCount} subtitle="Live on website" icon={CheckCircle2} />
          <PwStatCard title="Drafts" value={draftCount} subtitle="Hidden from public" icon={EyeOff} />
          <PwStatCard title="Countries" value={countries.length} subtitle="Destinations represented" icon={Globe} />
        </div>
      )}

      {/* Filter Bar */}
      <div className="pw-liquid-card-opaque pw-liquid-no-lift p-4">
        <span className="pw-liquid-sheen" aria-hidden="true" />
        <div className="relative z-[3] flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="flex-1 min-w-0">
            <PwInput
              aria-label="Search success stories"
              placeholder="Search student, university, course, or quote..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-full sm:w-44">
              <PwSelect
                aria-label="Filter by country"
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
              >
                <option value="ALL">All Countries</option>
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {c}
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
            {(search !== "" || countryFilter !== "ALL" || statusFilter !== "ALL") && (
              <PwButton
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch("")
                  setCountryFilter("ALL")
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
        <PwErrorState title="Could not load success stories" message={fetchError} onRetry={fetchStories} />
      ) : stories.length === 0 ? (
        <PwEmptyState
          icon={Award}
          title="No verified student stories yet"
          description="Only add real, student-approved admission stories and testimonials."
          actionLabel="Add Story"
          onAction={openCreateModal}
        />
      ) : filteredStories.length === 0 ? (
        <PwEmptyState
          icon={Search}
          title="No matching stories"
          description="Try clearing your search or changing the selected country and status filters."
          actionLabel="Clear filters"
          onAction={() => {
            setSearch("")
            setCountryFilter("ALL")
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
                  <th className="py-3 px-4 w-48">Student</th>
                  <th className="py-3 px-4">University &amp; Quote</th>
                  <th className="py-3 px-4 w-32">Status</th>
                  <th className="py-3 px-4 w-36 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[rgba(246,215,176,0.1)] text-[13.5px]">
                {filteredStories.map((story) => (
                  <tr key={story.id} className="hover:bg-[rgba(246,215,176,0.06)] transition-colors">
                    <td className="py-3.5 px-4 tabular-nums font-medium text-[var(--pw-ink-secondary)]">
                      #{story.display_order}
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-semibold text-[var(--pw-ink)]">{story.student_name}</div>
                      <div className="text-[12px] text-[var(--pw-ink-secondary)] mt-0.5">
                        {story.country}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 max-w-xl">
                      <div className="font-medium text-[var(--pw-ink)]">
                        {story.university}
                        {story.course ? ` · ${story.course}` : ""}
                      </div>
                      <p className="text-[12.5px] text-[var(--pw-ink-secondary)] mt-0.5 italic line-clamp-2">
                        &ldquo;{story.quote}&rdquo;
                      </p>
                    </td>
                    <td className="py-3.5 px-4">
                      <PwStatusBadge
                        status={story.is_published ? "Published" : "Draft"}
                        tone={story.is_published ? "success" : "warning"}
                      />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <PwButton
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => togglePublish(story)}
                          aria-label={story.is_published ? "Hide story from website" : "Publish story"}
                          title={story.is_published ? "Move to Draft" : "Publish"}
                        >
                          {story.is_published ? (
                            <EyeOff className="h-4 w-4 text-[var(--pw-ink-secondary)]" />
                          ) : (
                            <Eye className="h-4 w-4 text-[var(--pw-success)]" />
                          )}
                        </PwButton>
                        <PwButton
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditModal(story)}
                          aria-label="Edit story"
                          title="Edit"
                        >
                          <Edit2 className="h-4 w-4 text-[var(--pw-ink-secondary)]" />
                        </PwButton>
                        <PwButton
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteTarget(story)}
                          aria-label="Delete story"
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
        title={editingStory ? "Edit Success Story" : "Add Success Story"}
        description="Enter verified admission details and student-approved testimonial text."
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
            <PwButton type="submit" form="story-form" variant="primary" size="sm" loading={saving}>
              {editingStory ? "Save Changes" : "Create Story"}
            </PwButton>
          </div>
        }
      >
        <form id="story-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PwInput
              label="Student Name"
              required
              placeholder="e.g. Verified student name"
              value={studentName}
              onChange={(e) => {
                setStudentName(e.target.value)
                if (formErrors.studentName) setFormErrors((p) => ({ ...p, studentName: undefined }))
              }}
              error={formErrors.studentName}
            />
            <PwInput
              label="Country"
              required
              placeholder="e.g. United Kingdom"
              value={country}
              onChange={(e) => {
                setCountry(e.target.value)
                if (formErrors.country) setFormErrors((p) => ({ ...p, country: undefined }))
              }}
              error={formErrors.country}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PwInput
              label="University"
              required
              placeholder="e.g. University of Manchester"
              value={university}
              onChange={(e) => {
                setUniversity(e.target.value)
                if (formErrors.university) setFormErrors((p) => ({ ...p, university: undefined }))
              }}
              error={formErrors.university}
            />
            <PwInput
              label="Course / Degree (Optional)"
              placeholder="e.g. MSc Data Science"
              value={course}
              onChange={(e) => setCourse(e.target.value)}
            />
          </div>
          <PwTextarea
            label="Testimonial Quote"
            required
            rows={4}
            placeholder="Verified quote provided by the student..."
            value={quote}
            onChange={(e) => {
              setQuote(e.target.value)
              if (formErrors.quote) setFormErrors((p) => ({ ...p, quote: undefined }))
            }}
            error={formErrors.quote}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <PwInput
              label="Display Order"
              type="number"
              min={0}
              value={displayOrder}
              onChange={(e) => setDisplayOrder(e.target.value)}
            />
            <label className="flex items-center gap-2.5 pt-5 cursor-pointer select-none">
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
          </div>
        </form>
      </PwModal>

      {/* Delete Confirmation Modal */}
      <PwModal
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null)
        }}
        title="Delete Success Story"
        description="This permanently removes the student testimonial from the database."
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
              Delete Story
            </PwButton>
          </div>
        }
      >
        <p className="text-[13.5px] text-[var(--pw-ink)] leading-relaxed">
          Are you sure you want to delete the story for{" "}
          <span className="font-semibold">{deleteTarget?.student_name}</span>?
        </p>
      </PwModal>
    </div>
  )
}
