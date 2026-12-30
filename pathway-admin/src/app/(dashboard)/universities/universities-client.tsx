"use client"

import * as React from "react"
import {
  Award,
  ExternalLink,
  Landmark,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react"
import type { University } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import { findDuplicateUniversity } from "@/lib/universities/duplicate-utils"
import { DestinationsClientView } from "../destinations/destinations-client"
import {
  PwButton,
  PwEmptyState,
  PwErrorState,
  PwInput,
  PwModal,
  PwSelect,
  PwSkeleton,
  PwTabs,
  pwToast,
} from "@/components/design-system"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapDbUniversity(row: any): University {
  const name = row.name || "University"
  return {
    id: row.id,
    name,
    country: row.country || "United Kingdom",
    city: row.city || "",
    logo:
      row.logo_url ||
      name
        .split(" ")
        .map((w: string) => w[0])
        .join("")
        .slice(0, 4)
        .toUpperCase(),
    ranking: Number(row.global_ranking || 100),
    popularCourses: Array.isArray(row.popular_courses) ? row.popular_courses : [],
    tuitionRange: row.tuition_range || "Contact counsellor",
    intakes:
      Array.isArray(row.intakes) && row.intakes.length > 0
        ? row.intakes
        : ["September", "January"],
    deadline: row.deadline || "Rolling",
    entryRequirements: row.entry_requirements || "60%+ in relevant qualification",
    englishRequirements: row.ielts_minimum
      ? `IELTS ${row.ielts_minimum}+`
      : row.english_requirements || "IELTS 6.5+",
    scholarships: row.scholarships_available || "Merit scholarships available",
    website: row.website || "https://example.edu",
    type: (row.partner_status as University["type"]) || "Public Research",
  }
}

interface UniFormState {
  id?: string
  name: string
  country: string
  city: string
  ranking: string
  tuitionRange: string
  englishRequirements: string
  scholarships: string
  website: string
  type: string
  popularCoursesText: string
}

const EMPTY_UNI_FORM: UniFormState = {
  name: "",
  country: "United Kingdom",
  city: "",
  ranking: "",
  tuitionRange: "",
  englishRequirements: "",
  scholarships: "",
  website: "",
  type: "Public Research",
  popularCoursesText: "",
}

export function UniversitiesClientView({
  initialTab = "universities",
}: {
  initialTab?: "universities" | "destinations"
}) {
  const [activeTab, setActiveTab] = React.useState<"universities" | "destinations">(initialTab)
  const [universities, setUniversities] = React.useState<University[]>([])
  const [loading, setLoading] = React.useState(true)
  const [fetchError, setFetchError] = React.useState<string | null>(null)

  const [search, setSearch] = React.useState("")
  const [countryFilter, setCountryFilter] = React.useState("ALL")
  const [typeFilter, setTypeFilter] = React.useState("ALL")

  const [modalOpen, setModalOpen] = React.useState(false)
  const [formState, setFormState] = React.useState<UniFormState>(EMPTY_UNI_FORM)
  const [uniErrors, setUniErrors] = React.useState<Record<string, string>>({})
  const [uniDirty, setUniDirty] = React.useState(false)
  const [savingUni, setSavingUni] = React.useState(false)

  const fetchUniversities = React.useCallback(async () => {
    setFetchError(null)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("universities")
        .select("*")
        .order("global_ranking", { ascending: true })
      if (error) {
        setFetchError(error.message)
        return
      }
      if (data) setUniversities(data.map(mapDbUniversity))
    } catch (err) {
      setFetchError(err instanceof Error ? err.message : "Failed to load universities")
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    fetchUniversities()
  }, [fetchUniversities])

  const hasActiveFilters = search !== "" || countryFilter !== "ALL" || typeFilter !== "ALL"
  const clearFilters = () => {
    setSearch("")
    setCountryFilter("ALL")
    setTypeFilter("ALL")
  }

  const filteredUnis = React.useMemo(() => {
    const q = search.toLowerCase().trim()
    return universities.filter((u) => {
      const matchSearch =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q) ||
        u.popularCourses.some((c) => c.toLowerCase().includes(q))

      const matchCountry = countryFilter === "ALL" || u.country === countryFilter
      const matchType = typeFilter === "ALL" || u.type === typeFilter
      return matchSearch && matchCountry && matchType
    })
  }, [universities, search, countryFilter, typeFilter])

  const openCreateModal = () => {
    setFormState(EMPTY_UNI_FORM)
    setUniErrors({})
    setUniDirty(false)
    setModalOpen(true)
  }

  const openEditModal = (u: University) => {
    setFormState({
      id: u.id,
      name: u.name,
      country: u.country,
      city: u.city,
      ranking: u.ranking ? String(u.ranking) : "",
      tuitionRange: u.tuitionRange === "Contact counsellor" ? "" : u.tuitionRange,
      englishRequirements: u.englishRequirements,
      scholarships: u.scholarships,
      website: u.website,
      type: u.type,
      popularCoursesText: u.popularCourses.join(", "),
    })
    setUniErrors({})
    setUniDirty(false)
    setModalOpen(true)
  }

  const updateField = <K extends keyof UniFormState>(key: K, value: UniFormState[K]) => {
    setFormState((prev) => ({ ...prev, [key]: value }))
    setUniDirty(true)
    if (uniErrors[key]) {
      setUniErrors((prev) => {
        const next = { ...prev }
        delete next[key]
        return next
      })
    }
  }

  const duplicateMatch = React.useMemo(() => {
    if (!formState.name.trim()) return null
    return findDuplicateUniversity(
      universities,
      {
        name: formState.name,
        country: formState.country || "United Kingdom",
        city: formState.city,
      },
      formState.id
    )
  }, [universities, formState.name, formState.country, formState.city, formState.id])

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!formState.name.trim()) nextErrors.name = "University name is required."
    if (!formState.city.trim()) nextErrors.city = "City is required."
    if (duplicateMatch) {
      nextErrors.name = "This institution already exists in the directory."
    }
    if (Object.keys(nextErrors).length > 0) {
      setUniErrors(nextErrors)
      return
    }
    setUniErrors({})
    setSavingUni(true)

    const coursesArr = formState.popularCoursesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)

    const payload = {
      id: formState.id,
      name: formState.name.trim().replace(/\s+/g, " "),
      country: formState.country || "United Kingdom",
      city: formState.city.trim().replace(/\s+/g, " "),
      global_ranking: Number(formState.ranking) || 50,
      popular_courses: coursesArr.length > 0 ? coursesArr : ["Business", "Computer Science"],
      tuition_range: formState.tuitionRange.trim() || "Contact counsellor",
      scholarships_available: formState.scholarships.trim() || "Merit scholarships available",
      website: formState.website.trim() || "https://example.edu",
      partner_status: formState.type || "Public Research",
    }

    try {
      const res = await fetch("/api/universities", {
        method: formState.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      const body = (await res.json()) as {
        data?: Record<string, unknown>
        error?: string
        existing?: Record<string, unknown>
      }

      if (res.status === 409) {
        const msg = body.error || "This institution already exists in the directory."
        setUniErrors({ name: msg })
        if (body.existing) {
          const existingUni = mapDbUniversity(body.existing)
          setUniversities((prev) =>
            prev.some((u) => u.id === existingUni.id) ? prev : [...prev, existingUni]
          )
        }
        pwToast.error(msg)
        return
      }

      if (!res.ok || !body.data) {
        pwToast.error(
          formState.id ? "Failed to update university" : "Failed to add university",
          body.error
        )
        return
      }

      const saved = mapDbUniversity(body.data)
      if (formState.id) {
        setUniversities((prev) =>
          prev.map((u) => (u.id === formState.id ? saved : u))
        )
        pwToast.success(`Updated ${payload.name}`)
      } else {
        setUniversities((prev) => [...prev, saved])
        pwToast.success("University added")
      }
      setUniDirty(false)
      setModalOpen(false)
    } catch (err) {
      pwToast.error(
        formState.id ? "Failed to update university" : "Failed to add university",
        err instanceof Error ? err.message : "Network error"
      )
    } finally {
      setSavingUni(false)
    }
  }

  const handleDeleteUniversity = async (id: string, name: string) => {
    if (!window.confirm(`Delete "${name}"?`)) return
    const supabase = createClient()
    const { error } = await supabase.from("universities").delete().eq("id", id)
    if (error) {
      pwToast.error("Failed to delete university", error.message)
      return
    }
    setUniversities((prev) => prev.filter((u) => u.id !== id))
    pwToast.success(`University "${name}" deleted`)
  }

  const tabs = [
    { value: "universities", label: "Universities", count: universities.length },
    { value: "destinations", label: "Destinations" },
  ]

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)]">
            Universities &amp; Destinations
          </h1>
          <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-0.5">
            Browse partner universities, study destinations, entry requirements, and scholarships.
          </p>
        </div>

        {activeTab === "universities" && (
          <PwButton type="button" variant="primary" size="sm" onClick={openCreateModal}>
            <Plus className="h-4 w-4" /> Add University
          </PwButton>
        )}
      </div>

      <div>
        <PwTabs
          ariaLabel="Universities and destinations tabs"
          items={tabs}
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "universities" | "destinations")}
        />
      </div>

      {activeTab === "destinations" ? (
        <DestinationsClientView embedded />
      ) : (
        <>
          {/* Filter Bar */}
          <div className="glass-panel p-4">
            <div className="relative z-[3] flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
              <div className="flex-1 min-w-0">
                <PwInput
                  aria-label="Search universities"
                  placeholder="Search universities by name, course, or city..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  leftIcon={<Search className="h-4 w-4" />}
                />
              </div>

              <div className="grid grid-cols-2 sm:flex items-center gap-2">
                <div className="w-full sm:w-44">
                  <PwSelect
                    aria-label="Filter universities by country"
                    value={countryFilter}
                    onChange={(e) => setCountryFilter(e.target.value)}
                  >
                    <option value="ALL">All Countries</option>
                    <option value="United Kingdom">United Kingdom</option>
                    <option value="United States">United States</option>
                    <option value="Canada">Canada</option>
                    <option value="Australia">Australia</option>
                  </PwSelect>
                </div>

                <div className="w-full sm:w-44">
                  <PwSelect
                    aria-label="Filter universities by type"
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                  >
                    <option value="ALL">All Types</option>
                    <option value="Russell Group">Russell Group</option>
                    <option value="Ivy League / Tier 1">Ivy League / Tier 1</option>
                    <option value="Go8 Australia">Go8 Australia</option>
                    <option value="Public Research">Public Research</option>
                  </PwSelect>
                </div>

                {hasActiveFilters && (
                  <PwButton type="button" variant="ghost" size="sm" onClick={clearFilters}>
                    Clear filters
                  </PwButton>
                )}
              </div>
            </div>
          </div>

          {/* Grid / States */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <PwSkeleton className="h-64 rounded-[18px]" />
              <PwSkeleton className="h-64 rounded-[18px]" />
              <PwSkeleton className="h-64 rounded-[18px]" />
              <PwSkeleton className="h-64 rounded-[18px]" />
            </div>
          ) : fetchError ? (
            <PwErrorState
              title="Could not load universities"
              message={fetchError}
              onRetry={fetchUniversities}
            />
          ) : universities.length === 0 ? (
            <PwEmptyState
              icon={Landmark}
              title="No universities yet"
              description="Add a partner or target university to build your catalogue."
              actionLabel="Add University"
              onAction={openCreateModal}
            />
          ) : filteredUnis.length === 0 ? (
            <PwEmptyState
              icon={Search}
              title="No universities match your filters"
              description="Try clearing your search or country filters."
              actionLabel="Clear filters"
              onAction={clearFilters}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {filteredUnis.map((uni) => (
                <article
                  key={uni.id}
                  className="glass-card glass-card-interactive flex flex-col justify-between overflow-hidden"
                >
                  <div className="relative z-[3] p-6 space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-12 w-12 rounded-[14px] bg-[#E99445]/16 border border-[#E99445]/30 flex items-center justify-center shrink-0 p-1">
                          <span className="text-[11px] font-bold text-[#B45D14] text-center leading-tight break-all">
                            {uni.logo}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-[16px] font-bold text-[var(--pw-ink)] leading-snug">
                            {uni.name}
                          </h3>
                          <p className="text-[12px] text-[var(--pw-ink-secondary)] mt-0.5">
                            {uni.city ? `${uni.city}, ` : ""}
                            {uni.country}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="inline-flex items-center gap-1 text-[12px] font-semibold px-2.5 py-0.5 rounded-full bg-[var(--pw-surface-subtle)] text-[var(--pw-ink)] border border-[var(--pw-border)] tabular-nums">
                          <Award className="h-3 w-3 text-[var(--pw-orange)]" /> #{uni.ranking} Global
                        </span>
                        <p className="text-[11px] text-[var(--pw-ink-muted)] mt-1">{uni.type}</p>
                      </div>
                    </div>

                    {uni.popularCourses.length > 0 && (
                      <div>
                        <p className="text-[11px] font-medium text-[var(--pw-ink-muted)] mb-1.5">
                          Popular Courses
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {uni.popularCourses.map((c) => (
                            <span
                              key={c}
                              className="text-[12px] px-2.5 py-0.5 rounded-full bg-[var(--pw-surface-subtle)] text-[var(--pw-ink)] border border-[var(--pw-border)]"
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[var(--pw-border)] text-[12px]">
                      <div>
                        <span className="text-[var(--pw-ink-muted)] block text-[11px]">
                          Tuition Range
                        </span>
                        <strong className="text-[var(--pw-ink)]">{uni.tuitionRange}</strong>
                      </div>
                      <div>
                        <span className="text-[var(--pw-ink-muted)] block text-[11px]">
                          English Requirement
                        </span>
                        <strong className="text-[var(--pw-ink)]">{uni.englishRequirements}</strong>
                      </div>
                      <div>
                        <span className="text-[var(--pw-ink-muted)] block text-[11px]">
                          Intakes
                        </span>
                        <span className="text-[var(--pw-ink)] font-medium">
                          {uni.intakes.join(", ")}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--pw-ink-muted)] block text-[11px]">
                          Deadline
                        </span>
                        <span className="text-[var(--pw-warning)] font-medium">{uni.deadline}</span>
                      </div>
                    </div>

                    {uni.scholarships && (
                      <div className="p-3 rounded-[14px] bg-[var(--pw-orange-soft)] border border-[var(--pw-border)] text-[12px] flex items-start gap-2 text-[var(--pw-ink)]">
                        <Award className="h-4 w-4 text-[var(--pw-orange)] shrink-0 mt-0.5" />
                        <div>
                          <span className="font-semibold">Scholarships: </span>
                          <span>{uni.scholarships}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="relative z-[3] px-6 py-3.5 border-t border-[#8F8270]/20 bg-white/30 flex items-center justify-between text-[12px]">
                    <span className="text-[var(--pw-ink-muted)] truncate mr-3">
                      Entry: {uni.entryRequirements}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={uni.website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--pw-ink)] hover:text-[var(--pw-orange-hover)] font-semibold inline-flex items-center gap-1 mr-1.5"
                      >
                        Site <ExternalLink className="h-3 w-3" />
                      </a>
                      <PwButton
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => openEditModal(uni)}
                        title="Edit University"
                        aria-label={`Edit ${uni.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </PwButton>
                      <PwButton
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={() => handleDeleteUniversity(uni.id, uni.name)}
                        title="Delete University"
                        aria-label={`Delete ${uni.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--pw-danger)]" />
                      </PwButton>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Add / Edit University Modal */}
          <PwModal
            open={modalOpen}
            onOpenChange={(open) => {
              if (!open && uniDirty && !window.confirm("You have unsaved changes. Discard them?")) {
                return
              }
              setModalOpen(open)
              if (!open) {
                setUniErrors({})
                setUniDirty(false)
              }
            }}
            title={formState.id ? "Edit University Profile" : "Add University Profile"}
            description="Maintain admission requirements, tuition guidelines, and website links."
            size="lg"
          >
            <form noValidate onSubmit={handleSaveSubmit} className="space-y-4">
              <PwInput
                label="University name *"
                placeholder="e.g. University of Edinburgh"
                value={formState.name}
                onChange={(e) => updateField("name", e.target.value)}
                error={uniErrors.name}
              />

              {duplicateMatch && (
                <div
                  role="alert"
                  className="rounded-[12px] border border-[var(--pw-danger)]/35 bg-[var(--pw-danger)]/10 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12.5px]"
                >
                  <div>
                    <p className="font-semibold text-[var(--pw-danger)]">
                      This institution already exists in the directory.
                    </p>
                    <p className="text-[var(--pw-ink-secondary)] mt-0.5">
                      {duplicateMatch.name} — {duplicateMatch.city}, {duplicateMatch.country}
                    </p>
                  </div>
                  <PwButton
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => openEditModal(duplicateMatch)}
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit existing
                  </PwButton>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <PwSelect
                  label="Country"
                  value={formState.country}
                  onChange={(e) => updateField("country", e.target.value)}
                >
                  <option value="United Kingdom">United Kingdom</option>
                  <option value="United States">United States</option>
                  <option value="Canada">Canada</option>
                  <option value="Australia">Australia</option>
                  <option value="Germany">Germany</option>
                  <option value="Ireland">Ireland</option>
                </PwSelect>

                <PwInput
                  label="City *"
                  placeholder="Edinburgh"
                  value={formState.city}
                  onChange={(e) => updateField("city", e.target.value)}
                  error={uniErrors.city}
                />

                <PwInput
                  label="Global ranking"
                  type="number"
                  placeholder="27"
                  value={formState.ranking}
                  onChange={(e) => updateField("ranking", e.target.value)}
                />

                <PwInput
                  label="Tuition range"
                  placeholder="₹24 Lakh - ₹32 Lakh / year"
                  value={formState.tuitionRange}
                  onChange={(e) => updateField("tuitionRange", e.target.value)}
                />

                <PwInput
                  label="English requirement"
                  placeholder="IELTS 6.5 - 7.0 overall"
                  value={formState.englishRequirements}
                  onChange={(e) => updateField("englishRequirements", e.target.value)}
                />

                <PwSelect
                  label="Institution type"
                  value={formState.type}
                  onChange={(e) => updateField("type", e.target.value)}
                >
                  <option value="Russell Group">Russell Group</option>
                  <option value="Ivy League / Tier 1">Ivy League / Tier 1</option>
                  <option value="Go8 Australia">Go8 Australia</option>
                  <option value="Public Research">Public Research</option>
                  <option value="Direct Partner">Direct Partner</option>
                </PwSelect>
              </div>

              <PwInput
                label="Popular courses (comma separated)"
                placeholder="Computer Science, Data Science, MBA"
                value={formState.popularCoursesText}
                onChange={(e) => updateField("popularCoursesText", e.target.value)}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <PwInput
                  label="Scholarships"
                  placeholder="Merit awards available"
                  value={formState.scholarships}
                  onChange={(e) => updateField("scholarships", e.target.value)}
                />
                <PwInput
                  label="Official website"
                  placeholder="https://..."
                  value={formState.website}
                  onChange={(e) => updateField("website", e.target.value)}
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-[var(--pw-border)]">
                <PwButton
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    if (uniDirty && !window.confirm("You have unsaved changes. Discard them?")) {
                      return
                    }
                    setUniDirty(false)
                    setModalOpen(false)
                  }}
                >
                  Cancel
                </PwButton>
                <PwButton type="submit" variant="primary" loading={savingUni}>
                  {formState.id ? "Save Changes" : "Save University"}
                </PwButton>
              </div>
            </form>
          </PwModal>
        </>
      )}
    </div>
  )
}
