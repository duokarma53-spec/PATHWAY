"use client"

import * as React from "react"
import {
  Compass,
  Plus,
  Landmark,
  ShieldCheck,
  Calendar,
  IndianRupee,
  GraduationCap,
  Sparkles,
  BookOpen,
  MapPin,
  Clock,
  Trash2
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { Destination } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import { toast } from "sonner"
import { Modal } from "@/components/ui/modal"
import { Input, Textarea } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapDbDestination(row: any): Destination {
  return {
    id: row.id,
    name: row.name || "Destination",
    code: row.code || (row.name || "GL").slice(0, 2).toUpperCase(),
    flag: row.flag || "🌍",
    universitiesCount: Number(row.universities_count || 0),
    popularCourses: Array.isArray(row.popular_courses) && row.popular_courses.length > 0
      ? row.popular_courses
      : ["Computer Science", "Management", "Engineering"],
    visaInfo: row.visa_processing_time
      ? `Processing: ${row.visa_processing_time}${row.work_rights ? ` • Work rights: ${row.work_rights}` : ""}`
      : row.work_rights || "Standard Student Visa",
    intakeDates: Array.isArray(row.popular_intakes) && row.popular_intakes.length > 0
      ? row.popular_intakes.join(" / ")
      : "September / January",
    requirements: Array.isArray(row.requirements) && row.requirements.length > 0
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
  const [showAddModal, setShowAddModal] = React.useState(false)
  const [newDest, setNewDest] = React.useState<Partial<Destination>>({})
  const [destErrors, setDestErrors] = React.useState<Record<string, string>>({})
  const [destDirty, setDestDirty] = React.useState(false)
  const [savingDest, setSavingDest] = React.useState(false)

  const fetchDestinations = React.useCallback(async () => {
    try {
      const supabase = createClient()
      const { data } = await supabase
        .from("destinations")
        .select("*")
        .order("created_at", { ascending: true })
      if (data) {
        const mapped = data.map(mapDbDestination)
        setDestinations(mapped)
        setSelectedDest((prev) =>
          prev ? mapped.find((m) => m.id === prev.id) || mapped[0] || null : mapped[0] || null
        )
      }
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
        toast.error(error?.message || "Failed to save destination")
        return
      }
      const created = mapDbDestination(data)
      setDestinations((prev) => [...prev, created])
      setSelectedDest(created)
      setDestDirty(false)
      setShowAddModal(false)
      setNewDest({})
      toast.success(`Destination ${created.name} saved to Supabase`)
    } finally {
      setSavingDest(false)
    }
  }

  const handleDeleteDestination = async (id: string, name: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!window.confirm(`Are you sure you want to delete destination "${name}"?`)) {
      return
    }
    const supabase = createClient()
    const { error } = await supabase.from("destinations").delete().eq("id", id)
    if (error) {
      toast.error("Failed to delete destination")
      return
    }
    const filtered = destinations.filter((d) => d.id !== id)
    setDestinations(filtered)
    if (selectedDest?.id === id) {
      setSelectedDest(filtered[0] || null)
    }
    toast.success(`Destination "${name}" deleted`)
  }

  return (
    <div className={embedded ? "flex flex-col gap-6 min-w-0" : "flex flex-col gap-6 max-w-7xl mx-auto pb-12 min-w-0"}>
      {/* Header */}
      {!embedded ? (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
                Study Abroad Destinations
              </h1>
              <span className="px-2.5 py-0.5 rounded-[4px] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] text-xs font-bold border border-[var(--ds-border)]">
                {destinations.length} Key Regions
              </span>
            </div>
            <p className="text-xs md:text-sm text-muted-foreground mt-1">
              Country knowledgebase: visa processes, admission timelines, cost of living, and university directories.
            </p>
          </div>

          <Button
            onClick={() => setShowAddModal(true)}
            className="rounded-[4px] text-xs flex items-center gap-1.5"
          >
            <Plus className="h-4 w-4" /> Add Destination
          </Button>
        </div>
      ) : (
        <div className="flex justify-end">
          <Button
            size="sm"
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5"
          >
            <Plus className="h-4 w-4" /> Add Destination
          </Button>
        </div>
      )}

      {/* Country Selection Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {destinations.map((dest) => (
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
            className={`p-4 rounded-[8px] border text-left transition-colors cursor-pointer relative group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)] ${
              selectedDest?.id === dest.id
                ? "bg-[var(--ds-accent-subtle)] border-[var(--ds-accent)]"
                : "bg-[var(--ds-surface)] border-[var(--ds-border)] hover:bg-[var(--ds-bg)]"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-3xl">{dest.flag}</span>
              <button
                type="button"
                onClick={(e) => handleDeleteDestination(dest.id, dest.name, e)}
                className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded-[4px] text-[var(--ds-text-secondary)] hover:text-[var(--ds-danger)] hover:bg-[var(--ds-danger-subtle)] transition-all"
                title="Delete Destination"
                aria-label={`Delete ${dest.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <h3 className="font-semibold text-[var(--ds-text)] text-[14px] truncate">{dest.name}</h3>
            <p className="text-[12px] text-[var(--ds-text-secondary)] mt-0.5 tabular-nums">
              {dest.universitiesCount}+ Universities
            </p>
          </div>
        ))}
      </div>

      {/* Selected Country Deep-Dive Profile */}
      {loading ? (
        <Card className="p-8 text-center text-[14px] text-[var(--ds-text-secondary)]">
          Loading destinations...
        </Card>
      ) : !selectedDest ? (
        <Card className="p-8 text-center text-[14px] text-[var(--ds-text-secondary)]">
          No destinations recorded yet. Click &ldquo;Add Destination&rdquo; to create one.
        </Card>
      ) : (
      <Card>
        <CardHeader className="border-b border-[var(--ds-border)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-4xl">{selectedDest.flag}</span>
            <div>
              <CardTitle className="text-[20px] font-bold text-[var(--ds-text)]">
                {selectedDest.name} Country Guide
              </CardTitle>
              <p className="text-[12px] text-[var(--ds-text-secondary)] mt-0.5">
                Primary admission intake: {selectedDest.intakeDates}
              </p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)]">
              <span className="text-[12px] font-semibold text-[var(--ds-text-secondary)] flex items-center gap-1.5">
                <IndianRupee className="h-4 w-4 text-[var(--ds-accent)]" /> Estimated Tuition
              </span>
              <p className="text-[16px] font-bold text-[var(--ds-text)] mt-1">{selectedDest.estimatedTuition}</p>
            </div>
            <div className="p-4 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)]">
              <span className="text-[12px] font-semibold text-[var(--ds-text-secondary)] flex items-center gap-1.5">
                <Compass className="h-4 w-4 text-[var(--ds-success)]" /> Living Costs
              </span>
              <p className="text-[16px] font-bold text-[var(--ds-text)] mt-1">{selectedDest.livingCosts}</p>
            </div>
            <div className="p-4 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)]">
              <span className="text-[12px] font-semibold text-[var(--ds-text-secondary)] flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-[var(--ds-warning)]" /> Deadlines
              </span>
              <p className="text-[16px] font-bold text-[var(--ds-text)] mt-1">{selectedDest.importantDeadlines}</p>
            </div>
          </div>

          {/* Visa Guidelines */}
          <div className="p-5 rounded-[8px] bg-[var(--ds-accent-subtle)] border border-[var(--ds-border)] space-y-2">
            <h4 className="text-sm font-bold text-[var(--ds-accent)] flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" /> Student Visa & Immigration Framework
            </h4>
            <p className="text-xs md:text-sm text-foreground/90 leading-relaxed">
              {selectedDest.visaInfo}
            </p>
          </div>

          {/* Academic Entry Requirements */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-muted-foreground flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-primary" /> Admission Requirements
              </h4>
              <p className="text-xs text-foreground/90 leading-relaxed p-4 rounded-[8px] bg-muted/20 border border-border/40">
                {selectedDest.requirements}
              </p>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold text-muted-foreground flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--ds-warning)]" /> Scholarships & Bursaries
              </h4>
              <p className="text-xs text-foreground/90 leading-relaxed p-4 rounded-[8px] bg-muted/20 border border-border/40">
                {selectedDest.scholarships}
              </p>
            </div>
          </div>

          {/* Popular Courses */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-muted-foreground flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[var(--ds-accent)]" /> In-Demand Courses for International Students
            </h4>
            <div className="flex flex-wrap gap-2">
              {selectedDest.popularCourses.map((c) => (
                <span
                  key={c}
                  className="px-3 py-1.5 rounded-[8px] bg-card border border-border/60 text-xs font-medium text-foreground"
                >
                  {c}
                </span>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
      )}

      <Modal
        open={showAddModal}
        onOpenChange={(open) => {
          setShowAddModal(open)
          if (!open) {
            setDestErrors({})
            setDestDirty(false)
          }
        }}
        title="Add Country Destination"
        description="Add a destination market to your study abroad knowledgebase."
        dirty={destDirty}
        className="max-w-md"
      >
        <form noValidate onSubmit={handleAddSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="cName">Country name *</Label>
            <Input
              id="cName"
              placeholder="e.g. Germany"
              value={newDest.name || ""}
              onChange={(e) => {
                setNewDest({ ...newDest, name: e.target.value })
                setDestDirty(true)
                setDestErrors({})
              }}
            />
            {destErrors.name && (
              <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                {destErrors.name}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="cFlag">Country flag</Label>
              <Input
                id="cFlag"
                placeholder="🇩🇪"
                value={newDest.flag || ""}
                onChange={(e) => {
                  setNewDest({ ...newDest, flag: e.target.value })
                  setDestDirty(true)
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cCode">ISO code</Label>
              <Input
                id="cCode"
                placeholder="DE"
                value={newDest.code || ""}
                onChange={(e) => {
                  setNewDest({ ...newDest, code: e.target.value })
                  setDestDirty(true)
                }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cVisa">Visa overview</Label>
            <Textarea
              id="cVisa"
              rows={3}
              placeholder="e.g. National Student Visa with blocked account (€11,208)"
              value={newDest.visaInfo || ""}
              onChange={(e) => {
                setNewDest({ ...newDest, visaInfo: e.target.value })
                setDestDirty(true)
              }}
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (destDirty && !window.confirm("You have unsaved changes. Discard them?")) return
                setDestDirty(false)
                setShowAddModal(false)
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={savingDest}>
              {savingDest ? "Saving..." : "Save Destination"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
