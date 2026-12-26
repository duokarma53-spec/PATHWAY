"use client"

import * as React from "react"
import {
  BookOpen,
  Clock,
  Compass,
  GraduationCap,
  IndianRupee,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react"
import type { Destination } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import {
  PwButton,
  PwEmptyState,
  PwErrorState,
  PwInput,
  PwModal,
  PwSkeleton,
  PwTextarea,
  pwToast,
} from "@/components/design-system"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapDbDestination(row: any): Destination {
  return {
    id: row.id,
    name: row.name || "Destination",
    code: row.code || (row.name || "GL").slice(0, 2).toUpperCase(),
    flag: row.flag || "🌍",
    universitiesCount: Number(row.universities_count || 0),
    popularCourses:
      Array.isArray(row.popular_courses) && row.popular_courses.length > 0
        ? row.popular_courses
        : ["Computer Science", "Management", "Engineering"],
    visaInfo: row.visa_processing_time
      ? `Processing: ${row.visa_processing_time}${
          row.work_rights ? ` • Work rights: ${row.work_rights}` : ""
        }`
      : row.work_rights || "Standard Student Visa",
    intakeDates:
      Array.isArray(row.popular_intakes) && row.popular_intakes.length > 0
        ? row.popular_intakes.join(" / ")
        : "September / January",
    requirements:
      Array.isArray(row.requirements) && row.requirements.length > 0
        ? row.requirements.join(" • ")
        : "Academic transcripts & English proficiency",
    estimatedTuition: row.average_tuition || "Contact counsellor",
    livingCosts: row.living_cost || "Varies by city",
    scholarships: row.scholarships || "Merit scholarships available",
    importantDeadlines: row.important_deadlines || "Rolling",
  }
}

export function DestinationsClientView({ embedded = false }: { embedded?: boolean }) {
  const [destinations, setDestinations] = React.useState<Destination[]>([])
  const [selectedDest, setSelectedDest] = React.useState<Destination | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [fetchError, setFetchError] = React.useState<string | null>(null)

  const [showAddModal, setShowAddModal] = React.useState(false)
  const [newDest, setNewDest] = React.useState<Partial<Destination>>({})
  const [destErrors, setDestErrors] = React.useState<Record<string, string>>({})
  const [destDirty, setDestDirty] = React.useState(false)
  const [savingDest, setSavingDest] = React.useState(false)

  const fetchDestinations = React.useCallback(async () => {
    setFetchError(null)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("destinations")
        .select("*")
        .order("created_at", { ascending: true })
      if (error) {
        setFetchError(error.message)
        return
      }
      if (data) {
        const mapped = data.map(mapDbDestination)
        setDestinations(mapped)
        setSelectedDest((prev) =>
          prev ? mapped.find((m) => m.id === prev.id) || mapped[0] || null : mapped[0] || null
        )
      }
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : "Failed to load destinations")
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchDestinations()
  }, [fetchDestinations])

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newDest.name?.trim()) {
      setDestErrors({ name: "Country name is required." })
      return
    }
    setDestErrors({})
    setSavingDest(true)
    const cleanName = newDest.name.trim()
    const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("destinations")
        .insert([
          {
            name: cleanName,
            slug: `${slug}-${Date.now().toString().slice(-4)}`,
            code: newDest.code || cleanName.slice(0, 2).toUpperCase(),
            flag: newDest.flag || "🌍",
            visa_processing_time: newDest.visaInfo || "Standard Student Visa",
            average_tuition: newDest.estimatedTuition || "₹18 Lakh - ₹30 Lakh / year",
            living_cost: newDest.livingCosts || "₹10 Lakh / year",
            popular_intakes: ["September", "January"],
            requirements: ["Academic Transcripts", "English Proficiency"],
            is_published: true,
          },
        ])
        .select()
        .single()

      if (error || !data) {
        pwToast.error("Failed to save destination", error?.message)
        return
      }
      const created = mapDbDestination(data)
      setDestinations((prev) => [...prev, created])
      setSelectedDest(created)
      setDestDirty(false)
      setShowAddModal(false)
      setNewDest({})
      pwToast.success(`Destination ${created.name} saved`)
    } finally {
      setSavingDest(false)
    }
  }

  const handleDeleteDestination = async (id: string, name: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!window.confirm(`Delete destination "${name}"?`)) return
    const supabase = createClient()
    const { error } = await supabase.from("destinations").delete().eq("id", id)
    if (error) {
      pwToast.error("Failed to delete destination", error.message)
      return
    }
    const filtered = destinations.filter((d) => d.id !== id)
    setDestinations(filtered)
    if (selectedDest?.id === id) {
      setSelectedDest(filtered[0] || null)
    }
    pwToast.success(`Destination "${name}" deleted`)
  }

  return (
    <div
      className={
        embedded
          ? "flex flex-col gap-6 min-w-0"
          : "flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0"
      }
    >
      {!embedded ? (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)]">
              Study Abroad Destinations
            </h1>
            <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-0.5">
              Visa processes, admission timelines, cost of living, and destination guides.
            </p>
          </div>
          <PwButton type="button" variant="primary" size="sm" onClick={() => setShowAddModal(true)}>
            <Plus className="h-4 w-4" /> Add Destination
          </PwButton>
        </div>
      ) : (
        <div className="flex justify-end">
          <PwButton type="button" variant="primary" size="sm" onClick={() => setShowAddModal(true)}>
            <Plus className="h-4 w-4" /> Add Destination
          </PwButton>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <PwSkeleton className="h-28 rounded-[18px]" />
            <PwSkeleton className="h-28 rounded-[18px]" />
            <PwSkeleton className="h-28 rounded-[18px]" />
            <PwSkeleton className="h-28 rounded-[18px]" />
          </div>
          <PwSkeleton className="h-72 rounded-[18px]" />
        </div>
      ) : fetchError ? (
        <PwErrorState
          title="Could not load destinations"
          message={fetchError}
          onRetry={fetchDestinations}
        />
      ) : destinations.length === 0 ? (
        <PwEmptyState
          icon={Compass}
          title="No destinations recorded yet"
          description="Add a study destination country to build your advisory guide."
          actionLabel="Add Destination"
          onAction={() => setShowAddModal(true)}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {destinations.map((dest) => {
              const selected = selectedDest?.id === dest.id
              return (
                <div
                  key={dest.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedDest(dest)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault()
                      setSelectedDest(dest)
                    }
                  }}
                  className={`p-5 text-left cursor-pointer relative group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4A261] overflow-hidden ${
                    selected ? "pw-liquid-card-hero" : "pw-liquid-card"
                  }`}
                >
                  <span className="pw-liquid-sheen" aria-hidden="true" />
                  <div className="relative z-[3]">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-3xl">{dest.flag}</span>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteDestination(dest.id, dest.name, e)}
                      className={`opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-full transition-all ${
                        selected
                          ? "text-[#140D0A]/70 hover:text-[#140D0A] hover:bg-[rgba(20,13,10,0.16)]"
                          : "text-[#C9B5A6] hover:text-[#F4A261] hover:bg-[rgba(194,83,28,0.28)]"
                      }`}
                      title="Delete Destination"
                      aria-label={`Delete ${dest.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <h3
                    className={`font-semibold text-[14px] truncate ${
                      selected ? "text-[#140D0A]" : "text-[#FBF3EA]"
                    }`}
                  >
                    {dest.name}
                  </h3>
                  <p
                    className={`text-[12px] mt-0.5 tabular-nums ${
                      selected ? "text-[#140D0A]/80 font-medium" : "text-[#C9B5A6]"
                    }`}
                  >
                    {dest.universitiesCount}+ Universities
                  </p>
                  </div>
                </div>
              )
            })}
          </div>

          {selectedDest && (
            <div className="pw-liquid-card-opaque pw-liquid-no-lift overflow-hidden">
              <span className="pw-liquid-sheen" aria-hidden="true" />
              <div className="relative z-[3]">
              <div className="border-b border-[rgba(246,215,176,0.14)] p-6 flex items-center gap-3.5">
                <span className="text-4xl">{selectedDest.flag}</span>
                <div>
                  <h2 className="text-[20px] font-bold text-[var(--pw-ink)]">
                    {selectedDest.name} Country Guide
                  </h2>
                  <p className="text-[12px] text-[var(--pw-ink-secondary)] mt-0.5">
                    Primary admission intake: {selectedDest.intakeDates}
                  </p>
                </div>
              </div>

              <div className="p-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 pw-liquid-well">
                    <span className="text-[12px] font-medium text-[var(--pw-ink-secondary)] flex items-center gap-1.5">
                      <IndianRupee className="h-4 w-4 text-[var(--pw-orange)]" /> Estimated Tuition
                    </span>
                    <p className="text-[16px] font-bold text-[var(--pw-ink)] mt-1">
                      {selectedDest.estimatedTuition}
                    </p>
                  </div>
                  <div className="p-4 pw-liquid-well">
                    <span className="text-[12px] font-medium text-[var(--pw-ink-secondary)] flex items-center gap-1.5">
                      <Compass className="h-4 w-4 text-[var(--pw-success)]" /> Living Costs
                    </span>
                    <p className="text-[16px] font-bold text-[var(--pw-ink)] mt-1">
                      {selectedDest.livingCosts}
                    </p>
                  </div>
                  <div className="p-4 pw-liquid-well">
                    <span className="text-[12px] font-medium text-[var(--pw-ink-secondary)] flex items-center gap-1.5">
                      <Clock className="h-4 w-4 text-[var(--pw-warning)]" /> Deadlines
                    </span>
                    <p className="text-[16px] font-bold text-[var(--pw-ink)] mt-1">
                      {selectedDest.importantDeadlines}
                    </p>
                  </div>
                </div>

                <div className="p-5 pw-liquid-well space-y-2">
                  <h4 className="text-[13px] font-bold text-[var(--pw-ink)] flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[var(--pw-success)]" /> Student Visa &amp;
                    Immigration Framework
                  </h4>
                  <p className="text-[13px] text-[var(--pw-ink-secondary)] leading-relaxed">
                    {selectedDest.visaInfo}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2.5">
                    <h4 className="text-[13px] font-semibold text-[var(--pw-ink)] flex items-center gap-2">
                      <GraduationCap className="h-4 w-4 text-[var(--pw-orange)]" /> Admission
                      Requirements
                    </h4>
                    <p className="text-[13px] text-[var(--pw-ink-secondary)] leading-relaxed p-4 rounded-[14px] bg-[var(--pw-surface-subtle)] border border-[var(--pw-border)]">
                      {selectedDest.requirements}
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <h4 className="text-[13px] font-semibold text-[var(--pw-ink)] flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[var(--pw-warning)]" /> Scholarships &amp;
                      Bursaries
                    </h4>
                    <p className="text-[13px] text-[var(--pw-ink-secondary)] leading-relaxed p-4 rounded-[14px] bg-[var(--pw-surface-subtle)] border border-[var(--pw-border)]">
                      {selectedDest.scholarships}
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <h4 className="text-[13px] font-semibold text-[var(--pw-ink)] flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-[var(--pw-ink)]" /> In-Demand Courses
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {selectedDest.popularCourses.map((c) => (
                      <span
                        key={c}
                        className="px-3 py-1 rounded-full bg-[var(--pw-surface-subtle)] border border-[var(--pw-border)] text-[12px] font-medium text-[var(--pw-ink)]"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              </div>
            </div>
          )}
        </>
      )}

      <PwModal
        open={showAddModal}
        onOpenChange={(open) => {
          if (!open && destDirty && !window.confirm("You have unsaved changes. Discard them?")) {
            return
          }
          setShowAddModal(open)
          if (!open) {
            setDestErrors({})
            setDestDirty(false)
          }
        }}
        title="Add Country Destination"
        description="Add a destination market to your study abroad knowledgebase."
        size="md"
      >
        <form noValidate onSubmit={handleAddSubmit} className="space-y-4">
          <PwInput
            label="Country name *"
            placeholder="e.g. Germany"
            value={newDest.name || ""}
            onChange={(e) => {
              setNewDest({ ...newDest, name: e.target.value })
              setDestDirty(true)
              setDestErrors({})
            }}
            error={destErrors.name}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <PwInput
              label="Country flag"
              placeholder="🇩🇪"
              value={newDest.flag || ""}
              onChange={(e) => {
                setNewDest({ ...newDest, flag: e.target.value })
                setDestDirty(true)
              }}
            />
            <PwInput
              label="ISO code"
              placeholder="DE"
              value={newDest.code || ""}
              onChange={(e) => {
                setNewDest({ ...newDest, code: e.target.value })
                setDestDirty(true)
              }}
            />
          </div>

          <PwTextarea
            label="Visa overview"
            rows={3}
            placeholder="e.g. National Student Visa with blocked account"
            value={newDest.visaInfo || ""}
            onChange={(e) => {
              setNewDest({ ...newDest, visaInfo: e.target.value })
              setDestDirty(true)
            }}
          />

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-[var(--pw-border)]">
            <PwButton
              type="button"
              variant="secondary"
              onClick={() => {
                if (destDirty && !window.confirm("You have unsaved changes. Discard them?")) return
                setDestDirty(false)
                setShowAddModal(false)
              }}
            >
              Cancel
            </PwButton>
            <PwButton type="submit" variant="primary" loading={savingDest}>
              {savingDest ? "Saving..." : "Save Destination"}
            </PwButton>
          </div>
        </form>
      </PwModal>
    </div>
  )
}
