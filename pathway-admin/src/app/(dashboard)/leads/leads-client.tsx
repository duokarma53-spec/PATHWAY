"use client"

import * as React from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import {
  Phone,
  MessageCircle,
  Search,
  Calendar,
  Trash2,
  Download,
  Users,
  Plus,
  Mail,
  MapPin,
  Clock,
  Pencil,
  UserPlus,
  ExternalLink,
  Send,
} from "lucide-react"
import type { Lead } from "@/lib/crm-types"

type LeadStatus = Lead["status"]
import { createClient } from "@/lib/supabase/client"
import {
  getCachedAuthUser,
  getCachedQuery,
  invalidateCachePrefix,
  setCachedQuery,
} from "@/lib/cache/crm-cache"
import {
  convertLeadToStudentRecord,
  LEAD_STATUS_UI_TO_DB,
  mapDbLeadToLead,
  syncLeadFollowupTask,
} from "@/lib/leads/lead-mapper"
import {
  detectDuplicateLeads,
  type DuplicateReason,
} from "@/lib/leads/duplicate-utils"
import { triggerRemotePush } from "@/lib/notifications/push-service"
import { CountrySearchCombobox } from "@/components/ui/country-search-combobox"
import { formatIstDate, toIstDateKey } from "@/lib/date-time"
import { useLocalVault } from "@/lib/local-vault/vault-context"
import {
  ListPagination,
  SortableHead,
  SortState,
  toggleSort,
} from "@/components/ui/data-table-controls"
import {
  PwButton,
  PwDrawer,
  PwEmptyState,
  PwErrorState,
  PwInput,
  PwModal,
  PwSelect,
  PwStatusBadge,
  PwTableSkeleton,
  PwTabs,
  PwTextarea,
  pwToast,
} from "@/components/design-system"

type LeadSortKey =
  | "name"
  | "destination"
  | "source"
  | "counsellor"
  | "status"
  | "priority"
  | "createdDate"

const PAGE_SIZE = 25

const LEAD_LIST_COLUMNS =
  "id, full_name, email, phone, destination, course, intake, qualification, city, status, priority, lead_source, assigned_counsellor, next_followup_at, last_contacted_at, created_at, profiles(full_name)"

const STATUS_UI_TO_DB_FILTER: Record<string, string[]> = {
  New: ["new"],
  Contacted: ["contacted"],
  "Counselling Scheduled": ["counselling_scheduled"],
  "Counselling Completed": ["counselling_done", "counselling_completed", "shortlisting_in_progress"],
  Interested: ["interested"],
  "Application Started": ["application_started"],
  "Converted to Student": ["converted", "enrolled"],
  "Not Interested": ["not_interested"],
  Lost: ["lost"],
}

const SORT_COLUMN_MAP: Record<LeadSortKey, string> = {
  name: "full_name",
  destination: "destination",
  source: "lead_source",
  counsellor: "assigned_counsellor",
  status: "status",
  priority: "priority",
  createdDate: "created_at",
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function applyLeadServerFilters<T extends { in: any; eq: any; or: any; ilike: any }>(
  query: T,
  opts: {
    tab: "all" | "enquiries" | "uncontacted"
    search: string
    statusFilter: string
    priorityFilter: string
    destFilter: string
    sourceFilter: string
  }
): T {
  let q = query
  if (opts.tab === "enquiries") {
    q = q.or("lead_source.ilike.%website%,lead_source.ilike.%google%,lead_source.ilike.%fair%,lead_source.ilike.%seo%")
  } else if (opts.tab === "uncontacted") {
    q = q.eq("status", "new")
  }

  if (opts.statusFilter !== "ALL") {
    const mapped = STATUS_UI_TO_DB_FILTER[opts.statusFilter]
    if (mapped && mapped.length === 1) q = q.eq("status", mapped[0])
    else if (mapped && mapped.length > 1) q = q.in("status", mapped)
  }

  if (opts.priorityFilter !== "ALL") {
    q = q.eq("priority", opts.priorityFilter.toLowerCase())
  }

  if (opts.destFilter !== "ALL") {
    q = q.eq("destination", opts.destFilter)
  }

  if (opts.sourceFilter !== "ALL") {
    const src = opts.sourceFilter.toLowerCase()
    if (src === "website") {
      q = q.or("lead_source.ilike.%website%,lead_source.ilike.%google%,lead_source.ilike.%fair%,lead_source.ilike.%seo%")
    } else if (src === "phone") {
      q = q.or("lead_source.ilike.%phone%,lead_source.ilike.%call%")
    } else if (src === "instagram") {
      q = q.or("lead_source.ilike.%instagram%,lead_source.ilike.%social%")
    } else {
      q = q.ilike("lead_source", `%${src}%`)
    }
  }

  const term = opts.search.trim().replace(/[,%()]/g, " ")
  if (term) {
    q = q.or(
      `full_name.ilike.%${term}%,phone.ilike.%${term}%,email.ilike.%${term}%,course.ilike.%${term}%,destination.ilike.%${term}%`
    )
  }
  return q
}

interface LeadDrawerNote {
  id: string
  author: string
  content: string
  timestamp: string
}

interface LeadDrawerTimeline {
  id: string
  title: string
  description: string
  timestamp: string
  actor: string
}

interface LeadFormState {
  id?: string
  fullName: string
  phone: string
  email: string
  destination: string
  course: string
  intake: string
  qualification: string
  city: string
  leadSource: string
  priority: string
  nextFollowup: string
  message: string
}

const EMPTY_LEAD_FORM: LeadFormState = {
  fullName: "",
  phone: "",
  email: "",
  destination: "United Kingdom",
  course: "",
  intake: "Sept 2026",
  qualification: "",
  city: "",
  leadSource: "Website",
  priority: "medium",
  nextFollowup: "",
  message: "",
}

export function LeadsClientView({
  initialTab,
}: {
  initialTab?: "all" | "enquiries" | "uncontacted" | "duplicates"
}) {
  const searchParams = useSearchParams()
  const { ensureStudentFolderInVault } = useLocalVault()
  const urlTab = searchParams.get("tab")
  const urlDuplicates = searchParams.get("duplicates")
  const urlStatus = searchParams.get("status")
  const resolvedInitialTab: "all" | "enquiries" | "uncontacted" | "duplicates" =
    initialTab ||
    (urlTab === "duplicates" || urlDuplicates === "1"
      ? "duplicates"
      : urlTab === "enquiries"
      ? "enquiries"
      : urlTab === "uncontacted"
      ? "uncontacted"
      : "all")

  const resolvedInitialStatus =
    urlStatus && STATUS_UI_TO_DB_FILTER[urlStatus] ? urlStatus : "ALL"

  const [activeTab, setActiveTab] = React.useState<
    "all" | "enquiries" | "uncontacted" | "duplicates"
  >(resolvedInitialTab)
  const [leads, setLeads] = React.useState<Lead[]>([])
  const [totalCount, setTotalCount] = React.useState(0)
  const [tabCounts, setTabCounts] = React.useState({
    all: 0,
    enquiries: 0,
    uncontacted: 0,
    duplicates: 0,
  })
  const [dupReasonsMap, setDupReasonsMap] = React.useState<Map<string, DuplicateReason[]>>(
    () => new Map()
  )
  const [countries, setCountries] = React.useState<string[]>([
    "United Kingdom",
    "Canada",
    "United States",
    "Australia",
    "Germany",
    "Ireland",
  ])
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [search, setSearch] = React.useState("")
  const [debouncedSearch, setDebouncedSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState(resolvedInitialStatus)

  React.useEffect(() => {
    if (urlStatus && STATUS_UI_TO_DB_FILTER[urlStatus]) {
      setStatusFilter(urlStatus)
    } else if (!urlStatus) {
      setStatusFilter("ALL")
    }
  }, [urlStatus])
  const [priorityFilter, setPriorityFilter] = React.useState("ALL")
  const [destFilter, setDestFilter] = React.useState("ALL")
  const [sourceFilter, setSourceFilter] = React.useState("ALL")
  const [selectedLeads, setSelectedLeads] = React.useState<string[]>([])
  const [bulkBusy, setBulkBusy] = React.useState<
    "contacted" | "counselling" | "convert" | "delete" | null
  >(null)
  const bulkBusyRef = React.useRef(false)
  const fetchSeqRef = React.useRef(0)
  const realtimeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const [sort, setSort] = React.useState<SortState<LeadSortKey>>({
    key: "createdDate",
    direction: "desc",
  })
  const [page, setPage] = React.useState(1)

  // Quick Detail Drawer state
  const [drawerLead, setDrawerLead] = React.useState<Lead | null>(null)
  const [drawerLoading, setDrawerLoading] = React.useState(false)
  const [drawerNotes, setDrawerNotes] = React.useState<LeadDrawerNote[]>([])
  const [drawerTimeline, setDrawerTimeline] = React.useState<LeadDrawerTimeline[]>([])
  const [drawerFollowupDate, setDrawerFollowupDate] = React.useState("")
  const [savingFollowup, setSavingFollowup] = React.useState(false)
  const [newDrawerNote, setNewDrawerNote] = React.useState("")
  const [savingNote, setSavingNote] = React.useState(false)

  // Add / Edit Lead Modal state
  const [formOpen, setFormOpen] = React.useState(false)
  const [leadForm, setLeadForm] = React.useState<LeadFormState>(EMPTY_LEAD_FORM)
  const [formErrors, setFormErrors] = React.useState<Record<string, string>>({})
  const [savingForm, setSavingForm] = React.useState(false)

  React.useEffect(() => {
    setActiveTab(resolvedInitialTab)
  }, [resolvedInitialTab])

  React.useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search)
    }, 300)
    return () => clearTimeout(t)
  }, [search])

  const cacheKey = React.useMemo(
    () =>
      `leads:page:${page}:tab:${activeTab}:q:${debouncedSearch}:st:${statusFilter}:pr:${priorityFilter}:dest:${destFilter}:src:${sourceFilter}:sort:${sort.key}:${sort.direction}`,
    [page, activeTab, debouncedSearch, statusFilter, priorityFilter, destFilter, sourceFilter, sort]
  )

  const fetchLiveLeads = React.useCallback(
    async (force = false) => {
      setLoadError(null)
      try {
        const user = await getCachedAuthUser()

        if (!force) {
          const cached = getCachedQuery<{
            rows: Lead[]
            totalCount: number
            tabCounts: { all: number; enquiries: number; uncontacted: number; duplicates: number }
            countries: string[]
          }>(cacheKey)
          if (cached) {
            setLeads(cached.data.rows)
            setTotalCount(cached.data.totalCount)
            setTabCounts(cached.data.tabCounts)
            if (cached.data.countries.length > 0) setCountries(cached.data.countries)
            setLoading(false)
            if (!cached.isStale) return
          }
        }

        const reqSeq = ++fetchSeqRef.current
        if (leads.length === 0) setLoading(true)
        const supabase = createClient()
        const from = (page - 1) * PAGE_SIZE
        const to = from + PAGE_SIZE - 1
        const sortColumn = SORT_COLUMN_MAP[sort.key] || "created_at"

        const listQuery =
          activeTab === "duplicates"
            ? applyLeadServerFilters(
                supabase
                  .from("leads")
                  .select(LEAD_LIST_COLUMNS)
                  .order(sortColumn, { ascending: sort.direction === "asc" })
                  .limit(500),
                {
                  tab: "all",
                  search: debouncedSearch,
                  statusFilter,
                  priorityFilter,
                  destFilter,
                  sourceFilter,
                }
              )
            : applyLeadServerFilters(
                supabase
                  .from("leads")
                  .select(LEAD_LIST_COLUMNS, { count: "exact" })
                  .order(sortColumn, { ascending: sort.direction === "asc" })
                  .range(from, to),
                {
                  tab: activeTab,
                  search: debouncedSearch,
                  statusFilter,
                  priorityFilter,
                  destFilter,
                  sourceFilter,
                }
              )

        const [listRes, allCntRes, webCntRes, newCntRes, destRes, dupScanRes] = await Promise.all([
          listQuery,
          supabase.from("leads").select("id", { count: "exact", head: true }),
          supabase
            .from("leads")
            .select("id", { count: "exact", head: true })
            .or("lead_source.ilike.%website%,lead_source.ilike.%google%,lead_source.ilike.%fair%,lead_source.ilike.%seo%"),
          supabase.from("leads").select("id", { count: "exact", head: true }).eq("status", "new"),
          supabase.from("leads").select("destination").not("destination", "is", null).limit(100),
          supabase.from("leads").select("id, full_name, phone, email").limit(500),
        ])

        if (reqSeq !== fetchSeqRef.current) return
        if (listRes.error) {
          setLoadError(listRes.error.message)
          return
        }

        const dupAnalysis = detectDuplicateLeads(
          (dupScanRes.data || []).map((r) => ({
            id: r.id,
            fullName: r.full_name,
            phone: r.phone,
            email: r.email,
          }))
        )
        setDupReasonsMap(dupAnalysis.reasonsByLeadId)

        let mappedRows = (listRes.data || []).map((row) => mapDbLeadToLead(row, "LD"))
        let nextTotal = listRes.count ?? mappedRows.length

        if (activeTab === "duplicates") {
          const dupRows = mappedRows
            .filter((row) => dupAnalysis.duplicateLeadIds.has(row.id))
            .sort((a, b) => {
              const ka = dupAnalysis.groupKeyByLeadId.get(a.id) || ""
              const kb = dupAnalysis.groupKeyByLeadId.get(b.id) || ""
              if (ka !== kb) return ka.localeCompare(kb)
              return b.createdDate.localeCompare(a.createdDate)
            })
          nextTotal = dupRows.length
          mappedRows = dupRows.slice(from, to + 1)
        }

        const nextTabCounts = {
          all: allCntRes.count ?? nextTotal,
          enquiries: webCntRes.count ?? 0,
          uncontacted: newCntRes.count ?? 0,
          duplicates: dupAnalysis.duplicateLeadIds.size,
        }
        const uniqueCountries = Array.from(
          new Set(
            [
              "United Kingdom",
              "Canada",
              "United States",
              "Australia",
              "Germany",
              "Ireland",
              ...((destRes.data || []).map((d) => d.destination).filter(Boolean) as string[]),
            ].filter(Boolean)
          )
        ).sort()

        setLeads(mappedRows)
        setTotalCount(nextTotal)
        setTabCounts(nextTabCounts)
        setCountries(uniqueCountries)

        if (user?.id) {
          setCachedQuery(
            cacheKey,
            {
              rows: mappedRows,
              totalCount: nextTotal,
              tabCounts: nextTabCounts,
              countries: uniqueCountries,
            },
            user.id
          )
        }
      } catch (err: unknown) {
        setLoadError(err instanceof Error ? err.message : "Failed to load leads")
      } finally {
        setLoading(false)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cacheKey, page, activeTab, debouncedSearch, statusFilter, priorityFilter, destFilter, sourceFilter, sort]
  )

  React.useEffect(() => {
    fetchLiveLeads()
  }, [fetchLiveLeads])

  React.useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel("leads_client_sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "leads" }, () => {
        if (bulkBusyRef.current) return
        invalidateCachePrefix("leads:")
        invalidateCachePrefix("today:")
        if (realtimeTimerRef.current) clearTimeout(realtimeTimerRef.current)
        realtimeTimerRef.current = setTimeout(() => {
          if (!bulkBusyRef.current) {
            fetchLiveLeads(true)
          }
        }, 400)
      })
      .subscribe()

    return () => {
      if (realtimeTimerRef.current) clearTimeout(realtimeTimerRef.current)
      supabase.removeChannel(channel)
    }
  }, [fetchLiveLeads])

  React.useEffect(() => {
    setPage(1)
  }, [activeTab, debouncedSearch, statusFilter, priorityFilter, destFilter, sourceFilter, sort])

  const loadDrawerExtras = React.useCallback(async (leadItem: Lead) => {
    setDrawerLoading(true)
    setDrawerFollowupDate(
      leadItem.nextFollowUp && /^\d{4}-\d{2}-\d{2}/.test(leadItem.nextFollowUp)
        ? leadItem.nextFollowUp.slice(0, 10)
        : toIstDateKey(new Date())
    )
    try {
      const supabase = createClient()
      const [detailRes, notesRes, tlRes] = await Promise.all([
        supabase.from("leads").select("message, notes").eq("id", leadItem.id).maybeSingle(),
        supabase
          .from("notes")
          .select("id, content, created_at, profiles(full_name)")
          .eq("lead_id", leadItem.id)
          .order("created_at", { ascending: false })
          .limit(20),
        supabase
          .from("lead_timeline")
          .select("id, title, description, actor_name, created_at")
          .eq("lead_id", leadItem.id)
          .order("created_at", { ascending: false })
          .limit(20),
      ])

      const detailRow = detailRes.data
      if (detailRow) {
        setDrawerLead((prev) =>
          prev && prev.id === leadItem.id
            ? {
                ...prev,
                message: detailRow.message || prev.message || "",
                notes: detailRow.notes || detailRow.message || prev.notes || "",
              }
            : prev
        )
      }

      if (notesRes.data) {
        setDrawerNotes(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          notesRes.data.map((n: any) => ({
            id: n.id,
            author: n.profiles?.full_name || "Owner",
            content: n.content,
            timestamp: n.created_at ? new Date(n.created_at).toLocaleString("en-IN") : "",
          }))
        )
      } else {
        setDrawerNotes([])
      }

      if (tlRes.data) {
        setDrawerTimeline(
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          tlRes.data.map((t: any) => ({
            id: t.id,
            title: t.title,
            description: t.description || "",
            actor: t.actor_name || "Owner",
            timestamp: t.created_at ? new Date(t.created_at).toLocaleString("en-IN") : "",
          }))
        )
      } else {
        setDrawerTimeline([])
      }
    } finally {
      setDrawerLoading(false)
    }
  }, [])

  const openLeadDrawer = (leadItem: Lead) => {
    setDrawerLead(leadItem)
    setNewDrawerNote("")
    loadDrawerExtras(leadItem)
  }

  const openAddModal = () => {
    setLeadForm(EMPTY_LEAD_FORM)
    setFormErrors({})
    setFormOpen(true)
  }

  const openEditModal = (leadItem: Lead) => {
    setLeadForm({
      id: leadItem.id,
      fullName: leadItem.name,
      phone: leadItem.phone,
      email: leadItem.email,
      destination: leadItem.preferredDestination,
      course: leadItem.course === "Higher Education" ? "" : leadItem.course,
      intake: leadItem.intake === "Upcoming Intake" ? "" : leadItem.intake,
      qualification: leadItem.qualification === "Graduate" ? "" : leadItem.qualification,
      city: leadItem.city || "",
      leadSource: leadItem.leadSource,
      priority: leadItem.priority.toLowerCase(),
      nextFollowup:
        leadItem.nextFollowUp && /^\d{4}-\d{2}-\d{2}/.test(leadItem.nextFollowUp)
          ? leadItem.nextFollowUp.slice(0, 10)
          : "",
      message: leadItem.message || "",
    })
    setFormErrors({})
    setFormOpen(true)
  }

  const handleSaveLeadForm = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (leadForm.fullName.trim().length < 2) {
      errs.fullName = "Please enter the applicant's full name (min 2 characters)."
    }
    const digits = leadForm.phone.replace(/\D/g, "")
    if (digits.length < 7 || digits.length > 15) {
      errs.phone = "Enter a valid contact phone number (7–15 digits)."
    }
    if (leadForm.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leadForm.email.trim())) {
      errs.email = "Enter a valid email address or leave blank."
    }
    setFormErrors(errs)
    if (Object.keys(errs).length > 0) return

    setSavingForm(true)
    try {
      const supabase = createClient()
      const payload = {
        full_name: leadForm.fullName.trim(),
        phone: leadForm.phone.trim(),
        email: leadForm.email.trim() || null,
        destination: leadForm.destination,
        course: leadForm.course.trim() || null,
        intake: leadForm.intake.trim() || null,
        qualification: leadForm.qualification.trim() || null,
        city: leadForm.city.trim() || null,
        lead_source: leadForm.leadSource,
        priority: leadForm.priority,
        next_followup_at: leadForm.nextFollowup
          ? new Date(`${leadForm.nextFollowup}T11:30:00+05:30`).toISOString()
          : null,
        message: leadForm.message.trim() || null,
        updated_at: new Date().toISOString(),
      }

      if (leadForm.id) {
        const { data, error } = await supabase
          .from("leads")
          .update(payload)
          .eq("id", leadForm.id)
          .select(LEAD_LIST_COLUMNS)
          .single()

        if (error || !data) throw new Error(error?.message || "Failed to update lead")
        const updated = mapDbLeadToLead(data, "LD")
        await syncLeadFollowupTask(supabase, {
          leadId: updated.id,
          leadName: updated.name,
          dueDateIso: payload.next_followup_at,
          priority: payload.priority,
        }).catch(() => {})
        setLeads((prev) => prev.map((l) => (l.id === updated.id ? updated : l)))
        if (drawerLead?.id === updated.id) setDrawerLead(updated)
        invalidateCachePrefix("leads:")
        invalidateCachePrefix("tasks:")
        invalidateCachePrefix("today:")
        invalidateCachePrefix("sidebar:")
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("pathway_sidebar_refresh"))
        }
        pwToast.success("Lead details updated")
      } else {
        const user = await getCachedAuthUser()
        const { data, error } = await supabase
          .from("leads")
          .insert([
            {
              ...payload,
              status: "new",
              assigned_counsellor: user?.id || null,
            },
          ])
          .select(LEAD_LIST_COLUMNS)
          .single()

        if (error || !data) throw new Error(error?.message || "Failed to create lead")
        const created = mapDbLeadToLead(data, "LD")
        setLeads((prev) => [created, ...prev.filter((l) => l.id !== created.id)])
        if (payload.next_followup_at) {
          await syncLeadFollowupTask(supabase, {
            leadId: created.id,
            leadName: created.name,
            dueDateIso: payload.next_followup_at,
            priority: payload.priority,
          }).catch(() => {})
        }
        await supabase.from("lead_timeline").insert([
          {
            lead_id: created.id,
            stage: "New Lead",
            title: "Lead Created in CRM",
            description: `Added via ${leadForm.leadSource} for ${leadForm.destination}.`,
            actor_name: "Owner",
            completed: true,
          },
        ])
        invalidateCachePrefix("leads:")
        invalidateCachePrefix("tasks:")
        invalidateCachePrefix("today:")
        invalidateCachePrefix("sidebar:")
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("pathway_sidebar_refresh"))
        }
        void triggerRemotePush({
          title: `New Inquiry: ${created.name}`,
          body: `Added for ${created.preferredDestination} (${created.course}).`,
          url: "/leads",
          tag: `lead-${created.id}`,
        })
        pwToast.success("Enquiry saved")
        fetchLiveLeads(true)
      }
      setFormOpen(false)
    } catch (err: unknown) {
      pwToast.error("Could not save lead", err instanceof Error ? err.message : undefined)
    } finally {
      setSavingForm(false)
    }
  }

  const handleSaveDrawerFollowup = async () => {
    if (!drawerLead) return
    setSavingFollowup(true)
    try {
      const supabase = createClient()
      const iso = drawerFollowupDate
        ? new Date(`${drawerFollowupDate}T11:30:00+05:30`).toISOString()
        : null
      const { error } = await supabase
        .from("leads")
        .update({ next_followup_at: iso, updated_at: new Date().toISOString() })
        .eq("id", drawerLead.id)
      if (error) throw error

      await syncLeadFollowupTask(supabase, {
        leadId: drawerLead.id,
        leadName: drawerLead.name,
        dueDateIso: iso,
        priority: drawerLead.priority,
      }).catch(() => {})

      const nextLabel = drawerFollowupDate || "To be scheduled"
      setLeads((prev) =>
        prev.map((l) => (l.id === drawerLead.id ? { ...l, nextFollowUp: nextLabel } : l))
      )
      setDrawerLead((prev) => (prev ? { ...prev, nextFollowUp: nextLabel } : prev))
      invalidateCachePrefix("leads:")
      invalidateCachePrefix("tasks:")
      invalidateCachePrefix("today:")
      invalidateCachePrefix("sidebar:")
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("pathway_sidebar_refresh"))
      }
      pwToast.success(
        iso
          ? "Follow-up saved & synced to Tasks and Calendar"
          : "Next follow-up cleared"
      )
    } catch (err: unknown) {
      pwToast.error("Failed to save follow-up", err instanceof Error ? err.message : undefined)
    } finally {
      setSavingFollowup(false)
    }
  }

  const handleAddDrawerNote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!drawerLead || !newDrawerNote.trim()) return
    setSavingNote(true)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("notes")
        .insert([{ lead_id: drawerLead.id, content: newDrawerNote.trim(), is_pinned: false }])
        .select("id, content, created_at, profiles(full_name)")
        .single()
      if (error || !data) throw new Error(error?.message || "Failed to save note")

      setDrawerNotes((prev) => [
        {
          id: data.id,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          author: (data as any).profiles?.full_name || "Owner",
          content: data.content,
          timestamp: data.created_at ? new Date(data.created_at).toLocaleString("en-IN") : "Just now",
        },
        ...prev,
      ])
      setNewDrawerNote("")
      pwToast.success("Note saved")
    } catch (err: unknown) {
      pwToast.error("Failed to save note", err instanceof Error ? err.message : undefined)
    } finally {
      setSavingNote(false)
    }
  }

  const hasActiveFilters =
    search !== "" ||
    statusFilter !== "ALL" ||
    priorityFilter !== "ALL" ||
    destFilter !== "ALL" ||
    sourceFilter !== "ALL"

  const clearFilters = () => {
    setSearch("")
    setDebouncedSearch("")
    setStatusFilter("ALL")
    setPriorityFilter("ALL")
    setDestFilter("ALL")
    setSourceFilter("ALL")
  }

  const pagedLeads = leads

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedLeads(e.target.checked ? pagedLeads.map((l) => l.id) : [])
  }

  const handleSelectLead = (id: string) => {
    setSelectedLeads((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const handleStatusChange = async (id: string, newStatus: Lead["status"]) => {
    const previous = leads
    const today = new Date().toISOString().split("T")[0]
    setLeads((prev) =>
      prev.map((l) => (l.id === id ? { ...l, status: newStatus, lastContacted: today } : l))
    )
    if (drawerLead?.id === id) {
      setDrawerLead((prev) => (prev ? { ...prev, status: newStatus, lastContacted: today } : prev))
    }

    try {
      const supabase = createClient()
      if (newStatus === "Converted to Student") {
        const target = previous.find((l) => l.id === id)
        if (!target) throw new Error("Lead not found")
        const res = await convertLeadToStudentRecord(supabase, target)
        await ensureStudentFolderInVault(target.name, res.studentId)
      } else {
        const { error } = await supabase
          .from("leads")
          .update({
            status: LEAD_STATUS_UI_TO_DB[newStatus] || "new",
            last_contacted_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", id)
        if (error) throw error
      }
      invalidateCachePrefix("leads:")
      invalidateCachePrefix("students:")
      invalidateCachePrefix("today:")
      pwToast.success(`Lead status updated to ${newStatus}`)
      fetchLiveLeads(true)
    } catch (err: unknown) {
      setLeads(previous)
      pwToast.error(
        "Failed to save status",
        err instanceof Error ? err.message : undefined
      )
    }
  }

  const handleBulkStatus = async (newStatus: Lead["status"]) => {
    if (selectedLeads.length === 0 || bulkBusyRef.current) return
    const targetIds = [...selectedLeads]
    const previous = leads
    const supabase = createClient()
    const busyKey =
      newStatus === "Converted to Student"
        ? "convert"
        : newStatus === "Contacted"
          ? "contacted"
          : "counselling"

    bulkBusyRef.current = true
    setBulkBusy(busyKey)

    try {
      if (newStatus === "Converted to Student") {
        const selectedRecords = previous.filter((l) => targetIds.includes(l.id))
        const convertedIds: string[] = []
        const folderTasks: { name: string; studentId: string }[] = []
        let newlyCreated = 0
        let alreadyLinked = 0
        const failures: { name: string; reason: string }[] = []

        for (const leadItem of selectedRecords) {
          try {
            const res = await convertLeadToStudentRecord(supabase, leadItem)
            convertedIds.push(leadItem.id)
            folderTasks.push({ name: leadItem.name, studentId: res.studentId })
            if (res.alreadyExisted) alreadyLinked += 1
            else newlyCreated += 1
          } catch (itemErr: unknown) {
            failures.push({
              name: leadItem.name,
              reason:
                itemErr instanceof Error ? itemErr.message : "Conversion failed",
            })
          }
        }

        if (convertedIds.length > 0) {
          setLeads((prev) =>
            prev.map((l) =>
              convertedIds.includes(l.id) ? { ...l, status: newStatus } : l
            )
          )
        }
        setSelectedLeads([])
        invalidateCachePrefix("leads:")
        invalidateCachePrefix("students:")
        invalidateCachePrefix("today:")

        // Create local vault folders after DB state settles (non-blocking)
        void Promise.allSettled(
          folderTasks.map((t) => ensureStudentFolderInVault(t.name, t.studentId))
        )

        if (failures.length > 0) {
          const summary = [
            newlyCreated > 0 ? `${newlyCreated} created` : "",
            alreadyLinked > 0 ? `${alreadyLinked} already existed` : "",
            `${failures.length} skipped`,
          ]
            .filter(Boolean)
            .join(", ")
          const detail = failures
            .slice(0, 2)
            .map((f) => `${f.name}: ${f.reason}`)
            .join(" | ")
          pwToast.error(`Converted partially (${summary})`, detail)
        } else {
          const detail =
            alreadyLinked > 0
              ? `${newlyCreated} new student(s) created, ${alreadyLinked} already linked.`
              : `${newlyCreated} new student profile(s) created.`
          pwToast.success("Leads converted to Students", detail)
        }
        await fetchLiveLeads(true)
        return
      } else {
        const { error } = await supabase
          .from("leads")
          .update({
            status: LEAD_STATUS_UI_TO_DB[newStatus] || "new",
            last_contacted_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .in("id", targetIds)
        if (error) throw error
      }

      setLeads((prev) =>
        prev.map((l) => (targetIds.includes(l.id) ? { ...l, status: newStatus } : l))
      )
      setSelectedLeads([])
      invalidateCachePrefix("leads:")
      invalidateCachePrefix("students:")
      invalidateCachePrefix("today:")
      pwToast.success(`Updated ${targetIds.length} lead(s) to ${newStatus}`)
      await fetchLiveLeads(true)
    } catch (err: unknown) {
      setLeads(previous)
      pwToast.error(
        "Failed to update selected leads",
        err instanceof Error ? err.message : undefined
      )
    } finally {
      bulkBusyRef.current = false
      setBulkBusy(null)
    }
  }

  const handleDeleteLead = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete lead "${name}"?`)) return
    const snapshot = leads.find((l) => l.id === id)
    setLeads((prev) => prev.filter((l) => l.id !== id))
    setSelectedLeads((prev) => prev.filter((selId) => selId !== id))
    if (drawerLead?.id === id) setDrawerLead(null)

    try {
      const supabase = createClient()
      const { error } = await supabase.from("leads").delete().eq("id", id)
      if (error) throw error
      invalidateCachePrefix("leads:")
      invalidateCachePrefix("today:")
      pwToast.success(`Lead "${name}" deleted`)
      fetchLiveLeads(true)
    } catch (err: unknown) {
      if (snapshot) setLeads((prev) => [snapshot, ...prev.filter((l) => l.id !== id)])
      pwToast.error("Failed to delete lead", err instanceof Error ? err.message : undefined)
    }
  }

  const handleBulkDelete = async () => {
    if (selectedLeads.length === 0 || bulkBusyRef.current) return
    if (!window.confirm(`Are you sure you want to delete ${selectedLeads.length} selected leads?`)) {
      return
    }
    const toDelete = [...selectedLeads]
    const snapshots = leads.filter((l) => toDelete.includes(l.id))
    bulkBusyRef.current = true
    setBulkBusy("delete")
    setLeads((prev) => prev.filter((l) => !toDelete.includes(l.id)))
    setSelectedLeads([])

    try {
      const supabase = createClient()
      const { error } = await supabase.from("leads").delete().in("id", toDelete)
      if (error) throw error
      invalidateCachePrefix("leads:")
      invalidateCachePrefix("today:")
      pwToast.success(`Deleted ${toDelete.length} leads`)
      await fetchLiveLeads(true)
    } catch (err: unknown) {
      setLeads((prev) => [...snapshots, ...prev])
      setSelectedLeads(toDelete)
      pwToast.error("Failed to delete leads", err instanceof Error ? err.message : undefined)
    } finally {
      bulkBusyRef.current = false
      setBulkBusy(null)
    }
  }

  const handleExportCSV = async () => {
    const supabase = createClient()
    const sortColumn = SORT_COLUMN_MAP[sort.key] || "created_at"
    const { data, error } = await applyLeadServerFilters(
      supabase
        .from("leads")
        .select(LEAD_LIST_COLUMNS)
        .order(sortColumn, { ascending: sort.direction === "asc" })
        .limit(1000),
      {
        tab: activeTab === "duplicates" ? "all" : activeTab,
        search: debouncedSearch,
        statusFilter,
        priorityFilter,
        destFilter,
        sourceFilter,
      }
    )

    if (error) {
      pwToast.error("Could not export leads", error.message)
      return
    }

    let exportList = (data || []).map((row) => mapDbLeadToLead(row, "LD"))
    if (activeTab === "duplicates") {
      const dupAnalysis = detectDuplicateLeads(
        exportList.map((l) => ({
          id: l.id,
          fullName: l.name,
          phone: l.phone,
          email: l.email,
        }))
      )
      exportList = exportList.filter((l) => dupAnalysis.duplicateLeadIds.has(l.id))
    }
    const headers = [
      "Lead Code",
      "Name",
      "Email",
      "Phone",
      "Destination",
      "Course",
      "Intake",
      "Source",
      "Status",
      "Priority",
      "Counsellor",
    ]
    const rows = exportList.map((l) => [
      l.leadCode,
      `"${l.name}"`,
      l.email,
      l.phone,
      `"${l.preferredDestination}"`,
      `"${l.course}"`,
      l.intake,
      l.leadSource,
      l.status,
      l.priority,
      `"${l.assignedCounsellor}"`,
    ])
    const csvContent =
      "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const link = document.createElement("a")
    link.setAttribute("href", encodeURI(csvContent))
    link.setAttribute("download", `pathway_crm_leads_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    pwToast.success(`Exported ${exportList.length} leads to CSV`)
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 min-w-0">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)] leading-tight">
            Leads
          </h1>
          <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-1">
            Student enquiries from website, WhatsApp, phone and walk-ins.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PwButton type="button" variant="secondary" size="sm" onClick={handleExportCSV}>
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export CSV</span>
          </PwButton>
          <PwButton type="button" variant="primary" size="md" onClick={openAddModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Lead</span>
          </PwButton>
        </div>
      </div>

      {/* Tabs */}
      <PwTabs
        ariaLabel="Leads view filter"
        value={activeTab}
        onValueChange={(v) => {
          setActiveTab(v)
          setPage(1)
          setSelectedLeads([])
        }}
        items={[
          { value: "all", label: "All", count: tabCounts.all },
          { value: "enquiries", label: "Website enquiries", count: tabCounts.enquiries },
          { value: "uncontacted", label: "Uncontacted", count: tabCounts.uncontacted },
          { value: "duplicates", label: "Duplicates", count: tabCounts.duplicates },
        ]}
      />

      {activeTab === "duplicates" && (
        <div className="glass-pill rounded-[14px] px-4 py-2.5 text-[12.5px] text-[#6B4A16] border border-[#E99445]/35 bg-[#E99445]/10">
          Showing leads that share the same <strong>phone number</strong>, <strong>email</strong>, or <strong>full name</strong>. Tick redundant rows and click <strong>Delete</strong> to remove them cleanly.
        </div>
      )}

      {loadError && (
        <PwErrorState
          title="Could not load leads"
          message={loadError}
          onRetry={() => fetchLiveLeads(true)}
        />
      )}

      {/* Filter & Search Bar */}
      <div className="glass-panel p-4 space-y-3">
        <div className="relative z-[3] space-y-3">
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="flex-1 min-w-0">
            <PwInput
              placeholder="Search by name, email, phone, course or code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-4 w-4" />}
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
            <div className="sm:w-40">
              <PwSelect
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">All Statuses</option>
                <option value="New">New</option>
                <option value="Contacted">Contacted</option>
                <option value="Counselling Scheduled">Counselling Scheduled</option>
                <option value="Counselling Completed">Counselling Completed</option>
                <option value="Interested">Interested</option>
                <option value="Application Started">Application Started</option>
                <option value="Converted to Student">Converted to Student</option>
                <option value="Not Interested">Not Interested</option>
                <option value="Lost">Lost</option>
              </PwSelect>
            </div>

            <div className="sm:w-36">
              <PwSelect
                aria-label="Filter by priority"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
              >
                <option value="ALL">All Priorities</option>
                <option value="Urgent">Urgent</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </PwSelect>
            </div>

            <div className="sm:w-40">
              <PwSelect
                aria-label="Filter by country"
                value={destFilter}
                onChange={(e) => setDestFilter(e.target.value)}
              >
                <option value="ALL">All Countries</option>
                {countries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </PwSelect>
            </div>

            <div className="sm:w-36">
              <PwSelect
                aria-label="Filter by source"
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
              >
                <option value="ALL">All Sources</option>
                <option value="Website">Website</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Phone">Phone</option>
                <option value="Walk-in">Walk-in</option>
                <option value="Referral">Referral</option>
                <option value="Instagram">Instagram</option>
              </PwSelect>
            </div>

            {hasActiveFilters && (
              <PwButton type="button" variant="ghost" size="sm" onClick={clearFilters}>
                Clear filters
              </PwButton>
            )}
          </div>
        </div>

        {selectedLeads.length > 0 && (
          <div className="glass-pill rounded-[14px] flex flex-wrap items-center justify-between gap-2 p-3">
            <span className="text-[13px] font-semibold text-[var(--pw-ink)] tabular-nums">
              {selectedLeads.length} lead{selectedLeads.length > 1 ? "s" : ""} selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <PwButton
                type="button"
                size="sm"
                variant="secondary"
                disabled={Boolean(bulkBusy)}
                onClick={() => handleBulkStatus("Contacted")}
              >
                {bulkBusy === "contacted" ? "Updating..." : "Mark Contacted"}
              </PwButton>
              <PwButton
                type="button"
                size="sm"
                variant="secondary"
                disabled={Boolean(bulkBusy)}
                onClick={() => handleBulkStatus("Counselling Scheduled")}
              >
                {bulkBusy === "counselling" ? "Updating..." : "Schedule Counselling"}
              </PwButton>
              <PwButton
                type="button"
                size="sm"
                variant="primary"
                disabled={Boolean(bulkBusy)}
                onClick={() => handleBulkStatus("Converted to Student")}
              >
                {bulkBusy === "convert" ? "Converting..." : "Convert to Student"}
              </PwButton>
              <PwButton
                type="button"
                size="sm"
                variant="danger"
                disabled={Boolean(bulkBusy)}
                onClick={handleBulkDelete}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{bulkBusy === "delete" ? "Deleting..." : "Delete"}</span>
              </PwButton>
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Main Leads Table */}
      <div className="gymos-table overflow-hidden">
        <div className="relative z-[3]">
        {loading ? (
          <PwTableSkeleton rows={6} columns={7} />
        ) : pagedLeads.length === 0 && !hasActiveFilters ? (
          <div className="p-6">
            <PwEmptyState
              icon={Users}
              title={
                activeTab === "enquiries"
                  ? "No website enquiries yet"
                  : activeTab === "uncontacted"
                  ? "No uncontacted enquiries"
                  : "No leads recorded yet"
              }
              description={
                activeTab === "uncontacted"
                  ? "Every lead in your pipeline has already been contacted."
                  : "Add a walk-in, phone, or referral lead to get started."
              }
              actionLabel={activeTab === "uncontacted" ? undefined : "New Lead"}
              onAction={activeTab === "uncontacted" ? undefined : openAddModal}
              className="border-0 shadow-none"
            />
          </div>
        ) : pagedLeads.length === 0 ? (
          <div className="p-6">
            <PwEmptyState
              icon={Search}
              title="No leads match your filters"
              description="Try adjusting your search query or clearing active filters."
              actionLabel="Clear filters"
              onAction={clearFilters}
              className="border-0 shadow-none"
            />
          </div>
        ) : (
          <>
            {/* Mobile Card List (< 768px) */}
            <div className="md:hidden divide-y divide-[#8F8270]/15">
              {pagedLeads.map((lead) => {
                const isSelected = selectedLeads.includes(lead.id)
                const cleanPhone = (lead.phone || "").replace(/[^0-9]/g, "")
                return (
                  <div
                    key={lead.id}
                    onClick={() => openLeadDrawer(lead)}
                    className={`p-3.5 space-y-2.5 transition-colors cursor-pointer ${
                      isSelected ? "bg-[#E99445]/15" : "active:bg-white/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          aria-label={`Select ${lead.name}`}
                          checked={isSelected}
                          onClick={(e) => e.stopPropagation()}
                          onChange={() => handleSelectLead(lead.id)}
                          className="mt-1 h-4 w-4 rounded border-[var(--pw-border-strong)] accent-[var(--pw-orange)] shrink-0 cursor-pointer"
                        />
                        <div className="min-w-0">
                          <Link
                            href={`/leads/${lead.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="text-[14.5px] font-semibold text-[var(--pw-ink)] hover:text-[var(--pw-orange)] break-words leading-snug block"
                          >
                            {lead.name}
                          </Link>
                          <p className="text-[12px] text-[var(--pw-ink-secondary)] mt-0.5 break-words">
                            {lead.course} · {lead.preferredDestination}
                          </p>
                          <p className="text-[11.5px] text-[var(--pw-ink-muted)] mt-0.5 tabular-nums">
                            {lead.phone || "No phone"} · {lead.leadSource}
                            {lead.createdDate ? ` · ${lead.createdDate}` : ""}
                          </p>
                        </div>
                      </div>
                      <PwStatusBadge status={lead.status} />
                    </div>

                    {dupReasonsMap.get(lead.id) && (
                      <div className="flex flex-wrap gap-1 pl-6">
                        {dupReasonsMap.get(lead.id)!.map((reason) => (
                          <span
                            key={reason}
                            className="inline-flex items-center rounded-full bg-[#E99445]/15 border border-[#E99445]/35 px-2 py-0.5 text-[10.5px] font-semibold text-[#8F4A0E]"
                          >
                            {reason}
                          </span>
                        ))}
                      </div>
                    )}

                    <div
                      className="flex flex-wrap items-center justify-between gap-2 pl-6 pt-0.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center gap-1.5">
                        {cleanPhone && (
                          <>
                            <a
                              href={`tel:${lead.phone}`}
                              className="h-9 px-3 rounded-full border border-[var(--pw-border)] bg-[var(--pw-surface)] text-[var(--pw-ink)] inline-flex items-center gap-1.5 text-[12px] font-medium"
                              aria-label={`Call ${lead.name}`}
                            >
                              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Call</span>
                            </a>
                            <a
                              href={`https://wa.me/${cleanPhone}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="h-9 px-3 rounded-full border border-[var(--pw-border)] bg-[var(--pw-success-soft)] text-[var(--pw-success)] inline-flex items-center gap-1.5 text-[12px] font-medium"
                              aria-label={`WhatsApp ${lead.name}`}
                            >
                              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Chat</span>
                            </a>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <PwButton
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => openLeadDrawer(lead)}
                          className="h-9 rounded-full"
                        >
                          Open
                        </PwButton>
                        <button
                          type="button"
                          onClick={() => handleDeleteLead(lead.id, lead.name)}
                          className="h-9 w-9 rounded-full text-[var(--pw-ink-secondary)] hover:text-[var(--pw-danger)] hover:bg-[var(--pw-danger-soft)] inline-flex items-center justify-center cursor-pointer"
                          aria-label={`Delete ${lead.name}`}
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="hidden md:block overflow-x-auto custom-scrollbar">
              <table className="w-full text-left border-collapse text-[14px] tabular-nums">
                <thead>
                  <tr className="border-b border-[#8F8270]/20 text-[#77736C]">
                    <th className="py-3 px-4 w-10">
                      <input
                        type="checkbox"
                        aria-label="Select all visible leads"
                        checked={pagedLeads.length > 0 && selectedLeads.length === pagedLeads.length}
                        onChange={handleSelectAll}
                        className="rounded border-[var(--pw-border-strong)] accent-[var(--pw-orange)] cursor-pointer"
                      />
                    </th>
                    <SortableHead
                      label="Lead / Student"
                      active={sort.key === "name"}
                      direction={sort.direction}
                      onSort={() => setSort((s) => toggleSort(s, "name"))}
                    />
                    <SortableHead
                      label="Destination & Course"
                      active={sort.key === "destination"}
                      direction={sort.direction}
                      onSort={() => setSort((s) => toggleSort(s, "destination"))}
                    />
                    <SortableHead
                      label="Source"
                      active={sort.key === "source"}
                      direction={sort.direction}
                      onSort={() => setSort((s) => toggleSort(s, "source"))}
                    />
                    <SortableHead
                      label="Counsellor"
                      active={sort.key === "counsellor"}
                      direction={sort.direction}
                      onSort={() => setSort((s) => toggleSort(s, "counsellor"))}
                    />
                    <SortableHead
                      label="Status"
                      active={sort.key === "status"}
                      direction={sort.direction}
                      onSort={() => setSort((s) => toggleSort(s, "status"))}
                    />
                    <SortableHead
                      label="Priority"
                      active={sort.key === "priority"}
                      direction={sort.direction}
                      onSort={() => setSort((s) => toggleSort(s, "priority"))}
                    />
                    <SortableHead
                      label="Created"
                      active={sort.key === "createdDate"}
                      direction={sort.direction}
                      onSort={() => setSort((s) => toggleSort(s, "createdDate"))}
                    />
                    <th className="py-3 px-3 text-right text-[12px] font-semibold text-[var(--pw-ink-secondary)] whitespace-nowrap">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#8F8270]/15">
                  {pagedLeads.map((lead) => {
                    const isSelected = selectedLeads.includes(lead.id)
                    const cleanPhone = (lead.phone || "").replace(/[^0-9]/g, "")
                    return (
                      <tr
                        key={lead.id}
                        onClick={() => openLeadDrawer(lead)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-[#E99445]/16"
                            : "hover:bg-white/45"
                        }`}
                      >
                        <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Select ${lead.name}`}
                            checked={isSelected}
                            onChange={() => handleSelectLead(lead.id)}
                            className="rounded border-[var(--pw-border-strong)] accent-[var(--pw-orange)] cursor-pointer"
                          />
                        </td>

                        <td className="py-3 px-2.5 min-w-[170px]">
                          <div className="flex items-center gap-2.5">
                            <div className="h-9 w-9 rounded-full bg-[#E99445] border border-white/50 text-white flex items-center justify-center font-bold text-[12px] shrink-0 shadow-sm">
                              {lead.avatar || lead.name.slice(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <Link
                                href={`/leads/${lead.id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="font-semibold text-[var(--pw-ink)] hover:text-[var(--pw-orange)] truncate block"
                              >
                                {lead.name}
                              </Link>
                              <div className="text-[12px] text-[var(--pw-ink-secondary)] flex items-center gap-1.5 mt-0.5">
                                <span>{lead.leadCode}</span>
                                <span>·</span>
                                <span>{lead.phone || "No phone"}</span>
                              </div>
                              {dupReasonsMap.get(lead.id) && (
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {dupReasonsMap.get(lead.id)!.map((reason) => (
                                    <span
                                      key={reason}
                                      className="inline-flex items-center rounded-full bg-[#E99445]/18 border border-[#E99445]/40 px-2 py-0.5 text-[10px] font-semibold text-[#8F4A0E]"
                                    >
                                      {reason}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-2.5 min-w-[150px]">
                          <p className="font-medium text-[var(--pw-ink)]">{lead.course}</p>
                          <p className="text-[12px] text-[var(--pw-ink-secondary)] mt-0.5">
                            {lead.preferredDestination} · {lead.intake}
                          </p>
                        </td>

                        <td className="py-3 px-2.5 whitespace-nowrap text-[13px] text-[var(--pw-ink-secondary)]">
                          {lead.leadSource}
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap text-[13px] font-medium text-[var(--pw-ink)]">
                          {lead.assignedCounsellor}
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <PwStatusBadge status={lead.status} />
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <PwStatusBadge
                            status={lead.priority}
                            tone={
                              lead.priority === "Urgent"
                                ? "danger"
                                : lead.priority === "High"
                                ? "orange"
                                : lead.priority === "Medium"
                                ? "warning"
                                : "neutral"
                            }
                          />
                        </td>

                        <td className="py-3.5 px-3 whitespace-nowrap text-[12px] text-[var(--pw-ink-secondary)]">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{lead.createdDate || "—"}</span>
                          </div>
                        </td>

                        <td
                          className="py-3.5 px-4 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1.5">
                            {cleanPhone && (
                              <>
                                <a
                                  href={`tel:${lead.phone}`}
                                  className="h-8 w-8 rounded-[9999px] border border-[var(--pw-border)] bg-[var(--pw-surface)] hover:bg-[var(--pw-surface-subtle)] text-[var(--pw-ink)] inline-flex items-center justify-center transition-colors"
                                  title="Call Lead"
                                  aria-label={`Call ${lead.name}`}
                                >
                                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                                </a>
                                <a
                                  href={`https://wa.me/${cleanPhone}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="h-8 w-8 rounded-[9999px] border border-[var(--pw-border)] bg-[var(--pw-success-soft)] hover:opacity-90 text-[var(--pw-success)] inline-flex items-center justify-center transition-opacity"
                                  title="WhatsApp Lead"
                                  aria-label={`WhatsApp ${lead.name}`}
                                >
                                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                </a>
                              </>
                            )}
                            <PwButton
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => openLeadDrawer(lead)}
                            >
                              Quick view
                            </PwButton>
                            <button
                              type="button"
                              onClick={() => handleDeleteLead(lead.id, lead.name)}
                              className="h-8 w-8 rounded-[9999px] text-[var(--pw-ink-secondary)] hover:text-[var(--pw-danger)] hover:bg-[var(--pw-danger-soft)] inline-flex items-center justify-center transition-colors cursor-pointer"
                              title="Delete Lead"
                              aria-label={`Delete ${lead.name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <ListPagination
              page={page}
              pageSize={PAGE_SIZE}
              totalItems={totalCount}
              onPageChange={setPage}
            />
          </>
        )}
        </div>
      </div>

      {/* Quick Detail Drawer */}
      <PwDrawer
        open={Boolean(drawerLead)}
        onOpenChange={(open) => {
          if (!open) setDrawerLead(null)
        }}
        title={drawerLead?.name || "Lead Details"}
        description={
          drawerLead
            ? `${drawerLead.leadCode} · ${drawerLead.preferredDestination} · ${drawerLead.course}`
            : undefined
        }
        width="lg"
        footer={
          drawerLead && (
            <div className="flex flex-wrap items-center justify-between gap-2 w-full">
              <div className="flex items-center gap-2">
                <PwButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => openEditModal(drawerLead)}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit Lead</span>
                </PwButton>
                {drawerLead.status !== "Converted to Student" && (
                  <PwButton
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => handleStatusChange(drawerLead.id, "Converted to Student")}
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Convert to Student</span>
                  </PwButton>
                )}
              </div>
              <PwButton asChild variant="dark" size="sm">
                <Link href={`/leads/${drawerLead.id}`}>
                  <span>Full Profile</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </PwButton>
            </div>
          )
        }
      >
        {drawerLead && (
          <div className="space-y-6">
            {/* Call / WhatsApp / Email Bar */}
            <div className="flex flex-wrap items-center gap-2">
              {drawerLead.phone && drawerLead.phone !== "Not specified" && (
                <>
                  <PwButton asChild variant="dark" size="sm">
                    <a href={`tel:${drawerLead.phone}`}>
                      <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Call {drawerLead.phone}</span>
                    </a>
                  </PwButton>
                  <PwButton asChild variant="secondary" size="sm">
                    <a
                      href={`https://wa.me/${drawerLead.phone.replace(/[^0-9]/g, "")}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-[var(--pw-success)]" aria-hidden="true" />
                      <span>WhatsApp</span>
                    </a>
                  </PwButton>
                </>
              )}
              {drawerLead.email && drawerLead.email !== "Not specified" && (
                <PwButton asChild variant="secondary" size="sm">
                  <a href={`mailto:${drawerLead.email}`}>
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Email</span>
                  </a>
                </PwButton>
              )}
            </div>

            {/* Contact Info & Stage */}
            <div className="pw-liquid-well p-4 grid grid-cols-2 gap-3.5 text-[13px]">
              <div>
                <p className="text-[11px] font-medium text-[var(--pw-ink-secondary)]">Email</p>
                <p className="font-medium text-[var(--pw-ink)] truncate mt-0.5">
                  {drawerLead.email || "—"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[var(--pw-ink-secondary)]">City / Origin</p>
                <p className="font-medium text-[var(--pw-ink)] mt-0.5 inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[var(--pw-ink-muted)]" aria-hidden="true" />
                  {drawerLead.city || drawerLead.country || "India"}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[var(--pw-ink-secondary)]">Intake</p>
                <p className="font-medium text-[var(--pw-ink)] mt-0.5">{drawerLead.intake}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[var(--pw-ink-secondary)]">Source</p>
                <p className="font-medium text-[var(--pw-ink)] mt-0.5">{drawerLead.leadSource}</p>
              </div>
              <div className="col-span-2 pt-2 border-t border-[var(--pw-border)]">
                <PwSelect
                  label="Pipeline Stage"
                  value={drawerLead.status}
                  onChange={(e) => handleStatusChange(drawerLead.id, e.target.value as LeadStatus)}
                >
                  <option value="New">New</option>
                  <option value="Contacted">Contacted</option>
                  <option value="Counselling Scheduled">Counselling Scheduled</option>
                  <option value="Counselling Completed">Counselling Completed</option>
                  <option value="Interested">Interested</option>
                  <option value="Application Started">Application Started</option>
                  <option value="Converted to Student">Converted to Student</option>
                  <option value="Not Interested">Not Interested</option>
                  <option value="Lost">Lost</option>
                </PwSelect>
              </div>
            </div>

            {/* Enquiry Details & Wizard Selection Summary */}
            {drawerLead.message && (
              <div className="pw-liquid-well p-4 space-y-2">
                <h3 className="text-[13px] font-semibold text-[var(--pw-ink)]">
                  Enquiry Details
                </h3>
                <div className="text-[12.5px] leading-relaxed text-[var(--pw-ink-secondary)] whitespace-pre-wrap break-words">
                  {drawerLead.message}
                </div>
              </div>
            )}

            {/* Next Follow-up */}
            <div className="pw-liquid-well p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <h3 className="text-[14px] font-semibold text-[var(--pw-ink)] flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-[var(--pw-orange)]" aria-hidden="true" />
                  Next Follow-up
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-[var(--pw-ink-secondary)] tabular-nums">
                  <span>Today (IST): {formatIstDate(toIstDateKey(new Date()))}</span>
                  <span>·</span>
                  <span>
                    Saved:{" "}
                    {/^\d{4}-\d{2}-\d{2}/.test(drawerLead.nextFollowUp || "")
                      ? formatIstDate(drawerLead.nextFollowUp.slice(0, 10))
                      : "Not set"}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex-1 min-w-[160px]">
                  <PwInput
                    type="date"
                    aria-label="Next follow-up date"
                    value={drawerFollowupDate}
                    onChange={(e) => setDrawerFollowupDate(e.target.value)}
                  />
                </div>
                <PwButton
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => setDrawerFollowupDate(toIstDateKey(new Date()))}
                >
                  Today
                </PwButton>
                <PwButton
                  type="button"
                  variant="dark"
                  size="md"
                  loading={savingFollowup}
                  onClick={handleSaveDrawerFollowup}
                >
                  Save Date
                </PwButton>
              </div>
            </div>

            {/* Notes */}
            <div className="pw-liquid-well p-4 space-y-3">
              <h3 className="text-[14px] font-semibold text-[var(--pw-ink)]">
                Notes ({drawerNotes.length})
              </h3>
              <form onSubmit={handleAddDrawerNote} className="space-y-2">
                <PwTextarea
                  rows={2}
                  placeholder="Write a quick call summary or follow-up note..."
                  value={newDrawerNote}
                  onChange={(e) => setNewDrawerNote(e.target.value)}
                />
                <div className="flex justify-end">
                  <PwButton type="submit" variant="primary" size="sm" loading={savingNote}>
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add Note</span>
                  </PwButton>
                </div>
              </form>
              {drawerLoading ? (
                <p className="text-[12px] text-[var(--pw-ink-secondary)]">Loading notes...</p>
              ) : drawerNotes.length === 0 ? (
                <p className="text-[12px] text-[var(--pw-ink-secondary)] italic">No notes added yet.</p>
              ) : (
                <ul className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar">
                  {drawerNotes.map((n) => (
                    <li
                      key={n.id}
                      className="rounded-[12px] bg-[var(--pw-surface-subtle)] border border-[var(--pw-border)] p-3 text-[12px]"
                    >
                      <div className="flex items-center justify-between text-[var(--pw-ink-secondary)] mb-1">
                        <strong className="text-[var(--pw-ink)]">{n.author}</strong>
                        <span className="tabular-nums">{n.timestamp}</span>
                      </div>
                      <p className="text-[var(--pw-ink)] whitespace-pre-wrap">{n.content}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Activity History */}
            <div className="pw-liquid-well p-4 space-y-3">
              <h3 className="text-[14px] font-semibold text-[var(--pw-ink)]">
                Activity History ({drawerTimeline.length})
              </h3>
              {drawerLoading ? (
                <p className="text-[12px] text-[var(--pw-ink-secondary)]">Loading activity...</p>
              ) : drawerTimeline.length === 0 ? (
                <p className="text-[12px] text-[var(--pw-ink-secondary)] italic">
                  Inquiry created on {drawerLead.createdDate}.
                </p>
              ) : (
                <ul className="space-y-2.5 max-h-52 overflow-y-auto custom-scrollbar">
                  {drawerTimeline.map((item) => (
                    <li
                      key={item.id}
                      className="border-l-2 border-[var(--pw-orange)] pl-3 py-0.5 text-[12px]"
                    >
                      <p className="font-semibold text-[var(--pw-ink)]">{item.title}</p>
                      {item.description && (
                        <p className="text-[var(--pw-ink-secondary)]">{item.description}</p>
                      )}
                      <p className="text-[11px] text-[var(--pw-ink-muted)] mt-0.5 tabular-nums">
                        {item.actor} · {item.timestamp}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </PwDrawer>

      {/* Add / Edit Lead Modal */}
      <PwModal
        open={formOpen}
        onOpenChange={setFormOpen}
        title={leadForm.id ? "Edit Lead" : "New Lead"}
        description={
          leadForm.id
            ? "Update applicant contact and course preferences."
            : "Add a new student enquiry."
        }
        size="lg"
        footer={
          <>
            <PwButton
              type="button"
              variant="secondary"
              onClick={() => setFormOpen(false)}
              disabled={savingForm}
            >
              Cancel
            </PwButton>
            <PwButton type="submit" form="lead-upsert-form" variant="primary" loading={savingForm}>
              {leadForm.id ? "Save Changes" : "Save Lead"}
            </PwButton>
          </>
        }
      >
        <form id="lead-upsert-form" noValidate onSubmit={handleSaveLeadForm} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <PwInput
              label="Full name *"
              required
              placeholder="e.g. Aarav Mehta"
              value={leadForm.fullName}
              error={formErrors.fullName}
              onChange={(e) => {
                setLeadForm((p) => ({ ...p, fullName: e.target.value }))
                if (formErrors.fullName) setFormErrors((er) => ({ ...er, fullName: "" }))
              }}
            />
            <PwInput
              label="Contact phone *"
              required
              type="tel"
              placeholder="+91 98765 43210"
              value={leadForm.phone}
              error={formErrors.phone}
              onChange={(e) => {
                setLeadForm((p) => ({ ...p, phone: e.target.value }))
                if (formErrors.phone) setFormErrors((er) => ({ ...er, phone: "" }))
              }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <PwInput
              label="Email address"
              type="email"
              placeholder="student@example.com"
              value={leadForm.email}
              error={formErrors.email}
              onChange={(e) => {
                setLeadForm((p) => ({ ...p, email: e.target.value }))
                if (formErrors.email) setFormErrors((er) => ({ ...er, email: "" }))
              }}
            />
            <CountrySearchCombobox
              id="lead-destination-search"
              label="Preferred destination"
              value={leadForm.destination}
              onChange={(val) => setLeadForm((p) => ({ ...p, destination: val }))}
              placeholder="Search any country..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <PwInput
              label="Course / Major"
              placeholder="e.g. MSc Data Science"
              value={leadForm.course}
              onChange={(e) => setLeadForm((p) => ({ ...p, course: e.target.value }))}
            />
            <PwInput
              label="Target intake"
              placeholder="e.g. Sept 2026"
              value={leadForm.intake}
              onChange={(e) => setLeadForm((p) => ({ ...p, intake: e.target.value }))}
            />
            <PwInput
              label="City"
              placeholder="e.g. Dahod"
              value={leadForm.city}
              onChange={(e) => setLeadForm((p) => ({ ...p, city: e.target.value }))}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <PwSelect
              label="Lead source"
              value={leadForm.leadSource}
              onChange={(e) => setLeadForm((p) => ({ ...p, leadSource: e.target.value }))}
            >
              <option value="Website">Website</option>
              <option value="WhatsApp">WhatsApp</option>
              <option value="Phone">Phone</option>
              <option value="Walk-in">Walk-in</option>
              <option value="Referral">Referral</option>
              <option value="Instagram">Instagram</option>
            </PwSelect>
            <PwSelect
              label="Priority"
              value={leadForm.priority}
              onChange={(e) => setLeadForm((p) => ({ ...p, priority: e.target.value }))}
            >
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </PwSelect>
            <PwInput
              label="Next follow-up date"
              type="date"
              value={leadForm.nextFollowup}
              onChange={(e) => setLeadForm((p) => ({ ...p, nextFollowup: e.target.value }))}
            />
          </div>

          <PwTextarea
            label="Enquiry message / notes"
            rows={3}
            placeholder="Course goals, budget, or initial counselling context..."
            value={leadForm.message}
            onChange={(e) => setLeadForm((p) => ({ ...p, message: e.target.value }))}
          />
        </form>
      </PwModal>
    </div>
  )
}
