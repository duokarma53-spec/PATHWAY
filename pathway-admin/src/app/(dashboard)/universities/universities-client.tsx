"use client"

import * as React from "react"
import { NativeSelect } from "@/components/ui/select"
import {
  Landmark,
  Search,
  Filter,
  Plus,
  ExternalLink,
  Award,
  Globe,
  Clock,
  BookOpen,
  DollarSign,
  GraduationCap,
  Trash2
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { EmptyState } from "@/components/ui/empty-state"
import { ClearFiltersButton } from "@/components/ui/data-table-controls"
import { DestinationsClientView } from "../destinations/destinations-client"
import type { University } from "@/lib/crm-types"
import { createClient } from "@/lib/supabase/client"
import { toast } from "sonner"
import { Modal } from "@/components/ui/modal"
import { Label } from "@/components/ui/label"

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapDbUniversity(row: any): University {
  const name = row.name || "University"
  return {
    id: row.id,
    name,
    country: row.country || "United Kingdom",
    city: row.city || "",
    logo: row.logo_url || name.split(" ").map((w: string) => w[0]).join("").slice(0, 4).toUpperCase(),
    ranking: Number(row.global_ranking || 100),
    popularCourses: Array.isArray(row.popular_courses) ? row.popular_courses : [],
    tuitionRange: row.tuition_range || "Contact counsellor",
    intakes: Array.isArray(row.intakes) && row.intakes.length > 0 ? row.intakes : ["September", "January"],
    deadline: row.deadline || "Rolling",
    entryRequirements: row.entry_requirements || "60%+ in relevant qualification",
    englishRequirements: row.ielts_minimum ? `IELTS ${row.ielts_minimum}+` : (row.english_requirements || "IELTS 6.5+"),
    scholarships: row.scholarships_available || "Merit scholarships available",
    website: row.website || "https://example.edu",
    type: (row.partner_status as University["type"]) || "Public Research",
  }
}

export function UniversitiesClientView({
  initialTab = "universities",
}: {
  initialTab?: "universities" | "destinations"
}) {
  const [activeTab, setActiveTab] = React.useState<"universities" | "destinations">(initialTab)
  const [universities, setUniversities] = React.useState<University[]>([])
  const [search, setSearch] = React.useState("")
  const [countryFilter, setCountryFilter] = React.useState("ALL")
  const [typeFilter, setTypeFilter] = React.useState("ALL")
  const [showAddModal, setShowAddModal] = React.useState(false)
  const [newUni, setNewUni] = React.useState<Partial<University>>({})
  const [uniErrors, setUniErrors] = React.useState<Record<string, string>>({})
  const [uniDirty, setUniDirty] = React.useState(false)
  const [savingUni, setSavingUni] = React.useState(false)

  React.useEffect(() => {
    const supabase = createClient()
    supabase
      .from("universities")
      .select("*")
      .order("global_ranking", { ascending: true })
      .then(({ data }) => {
        if (data) setUniversities(data.map(mapDbUniversity))
      })
  }, [])

  const filteredUnis = React.useMemo(() => {
    return universities.filter((u) => {
      const matchSearch =
        search === "" ||
        u.name.toLowerCase().includes(search.toLowerCase()) ||
        u.city.toLowerCase().includes(search.toLowerCase()) ||
        u.popularCourses.some(c => c.toLowerCase().includes(search.toLowerCase()))

      const matchCountry = countryFilter === "ALL" || u.country === countryFilter
      const matchType = typeFilter === "ALL" || u.type === typeFilter

      return matchSearch && matchCountry && matchType
    })
  }, [universities, search, countryFilter, typeFilter])

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!newUni.name?.trim()) nextErrors.name = "University name is required."
    if (!newUni.city?.trim()) nextErrors.city = "City is required."
    if (Object.keys(nextErrors).length > 0) {
      setUniErrors(nextErrors)
      return
    }
    setUniErrors({})
    setSavingUni(true)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("universities")
        .insert([
          {
            name: newUni.name!.trim(),
            country: newUni.country || "United Kingdom",
            city: newUni.city!.trim(),
            global_ranking: Number(newUni.ranking) || 50,
            popular_courses: newUni.popularCourses || ["Business", "Computer Science"],
            tuition_range: newUni.tuitionRange || "₹20 Lakh - ₹30 Lakh / year",
            scholarships_available: newUni.scholarships || "Merit awards available",
            website: newUni.website || "https://example.edu",
            partner_status: newUni.type || "Direct Partner",
          },
        ])
        .select()
        .single()

      if (error || !data) {
        toast.error(error?.message || "Failed to add university")
        return
      }
      setUniversities((prev) => [...prev, mapDbUniversity(data)])
      setUniDirty(false)
      setShowAddModal(false)
      setNewUni({})
      toast.success("University saved to Supabase")
    } finally {
      setSavingUni(false)
    }
  }

  const handleDeleteUniversity = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete "${name}"?`)) {
      return;
    }
    const supabase = createClient()
    const { error } = await supabase.from("universities").delete().eq("id", id)
    if (error) {
      toast.error("Failed to delete university")
      return
    }
    setUniversities((prev) => prev.filter((u) => u.id !== id));
    toast.success(`University "${name}" deleted`);
  };

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-12 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--ds-text)]">
              Universities &amp; Destinations
            </h1>
            <span className="px-2.5 py-0.5 rounded-[4px] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] text-xs font-medium border border-[var(--ds-border)]">
              {universities.length} Institutions
            </span>
          </div>
          <p className="text-sm text-[var(--ds-text-secondary)] mt-1">
            Browse partner universities, study destinations, admission requirements, and visa guidelines.
          </p>
        </div>

        {activeTab === "universities" && (
          <Button
            size="sm"
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5"
          >
            <Plus className="h-4 w-4" /> Add University Profile
          </Button>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "universities" | "destinations")}>
        <TabsList>
          <TabsTrigger value="universities">Universities ({universities.length})</TabsTrigger>
          <TabsTrigger value="destinations">Destinations</TabsTrigger>
        </TabsList>
      </Tabs>

      {activeTab === "destinations" ? (
        <DestinationsClientView embedded />
      ) : (
        <>

      {/* Filter Bar */}
      <Card className="border-border/60 bg-card/75">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 w-full sm:min-w-[240px]">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search universities by name, course, or city..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 h-10 rounded-[8px] bg-muted/30 border-border/50 text-sm w-full"
              />
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2 w-full sm:w-auto">
              <NativeSelect
                aria-label="Filter universities by country"
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
                className="h-9 sm:w-auto"
              >
                <option value="ALL">All Countries</option>
                <option value="United Kingdom">United Kingdom</option>
                <option value="United States">United States</option>
                <option value="Canada">Canada</option>
                <option value="Australia">Australia</option>
              </NativeSelect>

              <NativeSelect
                aria-label="Filter universities by type"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="h-9 sm:w-auto"
              >
                <option value="ALL">All Types</option>
                <option value="Russell Group">Russell Group</option>
                <option value="Ivy League / Tier 1">Ivy League / Tier 1</option>
                <option value="Go8 Australia">Go8 Australia</option>
                <option value="Public Research">Public Research</option>
              </NativeSelect>

              <ClearFiltersButton
                visible={search !== "" || countryFilter !== "ALL" || typeFilter !== "ALL"}
                onClear={() => {
                  setSearch("")
                  setCountryFilter("ALL")
                  setTypeFilter("ALL")
                }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* University Cards Grid / Empty States */}
      {universities.length === 0 ? (
        <EmptyState
          icon={Landmark}
          title="No universities yet"
          description="Add a partner or target university to build your catalogue."
          actionLabel="Add University Profile"
          onAction={() => setShowAddModal(true)}
        />
      ) : filteredUnis.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No universities match your filters"
          description="Try clearing your search or country filters."
          actionLabel="Clear filters"
          onAction={() => {
            setSearch("")
            setCountryFilter("ALL")
            setTypeFilter("ALL")
          }}
        />
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredUnis.map((uni) => (
          <Card
            key={uni.id}
            className="flex flex-col justify-between"
          >
            <CardContent className="p-6 space-y-4">
              {/* Header: Logo, Name, Ranking */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-[8px] bg-[var(--ds-accent-subtle)] border border-[var(--ds-border)] flex items-center justify-center shrink-0 overflow-hidden p-1">
                    <span className="text-[11px] font-bold text-[var(--ds-accent)] text-center leading-tight break-all w-full">
                      {uni.logo}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-[16px] font-semibold text-[var(--ds-text)] leading-snug">{uni.name}</h3>
                    <p className="text-[12px] text-[var(--ds-text-secondary)] mt-0.5">
                      {uni.city}, {uni.country}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="inline-flex items-center gap-1 text-[12px] font-semibold px-2 py-0.5 rounded-[4px] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] border border-[var(--ds-border)] tabular-nums">
                    <Award className="h-3 w-3" /> #{uni.ranking} Global
                  </span>
                  <p className="text-[12px] text-[var(--ds-text-secondary)] mt-1">{uni.type}</p>
                </div>
              </div>

              {/* Popular courses */}
              <div>
                <p className="text-[11px] font-semibold text-muted-foreground mb-1.5">
                  Popular Courses
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {uni.popularCourses.map((c) => (
                    <span key={c} className="text-xs px-2 py-0.5 rounded-[4px] bg-muted/60 text-foreground border border-border/40">
                      {c}
                    </span>
                  ))}
                </div>
              </div>

              {/* Requirements & Info */}
              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-border/40 text-xs">
                <div>
                  <span className="text-muted-foreground block text-[11px]">Tuition Range:</span>
                  <strong className="text-foreground">{uni.tuitionRange}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">English Requirement:</span>
                  <strong className="text-primary">{uni.englishRequirements}</strong>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">Next Intake:</span>
                  <span className="text-foreground font-medium">{uni.intakes.join(", ")}</span>
                </div>
                <div>
                  <span className="text-muted-foreground block text-[11px]">Application Deadline:</span>
                  <span className="text-[var(--ds-warning)] font-medium">{uni.deadline}</span>
                </div>
              </div>

              {/* Scholarships note */}
              {uni.scholarships && (
                <div className="p-3 rounded-[8px] bg-primary/10 border border-primary/20 text-xs flex items-start gap-2 text-primary">
                  <Award className="h-4 w-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold">Scholarship Highlight: </span>
                    <span>{uni.scholarships}</span>
                  </div>
                </div>
              )}
            </CardContent>

            <div className="px-6 py-3.5 border-t border-border/40 bg-muted/20 flex items-center justify-between text-xs">
              <span className="text-muted-foreground text-[11px]">Entry: {uni.entryRequirements}</span>
              <div className="flex items-center gap-3">
                <a
                  href={uni.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary hover:underline font-semibold flex items-center gap-1 shrink-0"
                >
                  Official Site <ExternalLink className="h-3 w-3" />
                </a>
                <button
                  onClick={() => handleDeleteUniversity(uni.id, uni.name)}
                  className="p-1 rounded text-muted-foreground/60 hover:text-[var(--ds-danger)] hover:bg-[var(--ds-danger-subtle)] transition-colors"
                  title="Delete University"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </Card>
        ))}
      </div>
      )}

      <Modal
        open={showAddModal}
        onOpenChange={(open) => {
          setShowAddModal(open)
          if (!open) {
            setUniErrors({})
            setUniDirty(false)
          }
        }}
        title="Add University Profile"
        description="Provide admission requirements, tuition guidelines, and intake details."
        dirty={uniDirty}
        className="max-w-lg"
      >
        <form noValidate onSubmit={handleAddSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="uniName">University name *</Label>
            <Input
              id="uniName"
              placeholder="e.g. University of Edinburgh"
              value={newUni.name || ""}
              onChange={(e) => {
                setNewUni({ ...newUni, name: e.target.value })
                setUniDirty(true)
                setUniErrors((prev) => {
                  const next = { ...prev }
                  delete next.name
                  return next
                })
              }}
            />
            {uniErrors.name && (
              <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                {uniErrors.name}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="uniCountry">Country</Label>
              <NativeSelect
                id="uniCountry"
                value={newUni.country || "United Kingdom"}
                onChange={(e) => {
                  setNewUni({ ...newUni, country: e.target.value })
                  setUniDirty(true)
                }}
              >
                <option value="United Kingdom">United Kingdom</option>
                <option value="United States">United States</option>
                <option value="Canada">Canada</option>
                <option value="Australia">Australia</option>
              </NativeSelect>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="uniCity">City *</Label>
              <Input
                id="uniCity"
                placeholder="Edinburgh"
                value={newUni.city || ""}
                onChange={(e) => {
                  setNewUni({ ...newUni, city: e.target.value })
                  setUniDirty(true)
                  setUniErrors((prev) => {
                    const next = { ...prev }
                    delete next.city
                    return next
                  })
                }}
              />
              {uniErrors.city && (
                <p role="alert" className="text-[12px] text-[var(--ds-danger)]">
                  {uniErrors.city}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="uniRank">Global ranking</Label>
              <Input
                id="uniRank"
                type="number"
                placeholder="27"
                value={newUni.ranking || ""}
                onChange={(e) => {
                  setNewUni({ ...newUni, ranking: Number(e.target.value) })
                  setUniDirty(true)
                }}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="uniFees">Tuition range</Label>
              <Input
                id="uniFees"
                placeholder="₹24 Lakh - ₹32 Lakh / year"
                value={newUni.tuitionRange || ""}
                onChange={(e) => {
                  setNewUni({ ...newUni, tuitionRange: e.target.value })
                  setUniDirty(true)
                }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="uniEnglish">English requirement</Label>
            <Input
              id="uniEnglish"
              placeholder="IELTS 6.5 - 7.0 overall"
              value={newUni.englishRequirements || ""}
              onChange={(e) => {
                setNewUni({ ...newUni, englishRequirements: e.target.value })
                setUniDirty(true)
              }}
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (uniDirty && !window.confirm("You have unsaved changes. Discard them?")) return
                setUniDirty(false)
                setShowAddModal(false)
              }}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={savingUni}>
              {savingUni ? "Saving..." : "Save University"}
            </Button>
          </div>
        </form>
      </Modal>
        </>
      )}
    </div>
  )
}
