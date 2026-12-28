"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  Phone,
  MessageCircle,
  Mail,
  ArrowLeft,
  MapPin,
  Clock,
  UserPlus,
  Plus,
  Send,
  Trash2,
  Pin,
  Pencil,
  FileText,
} from "lucide-react"
import type { Lead } from "@/lib/crm-types"

type LeadStatus = Lead["status"]
import { createClient } from "@/lib/supabase/client"
import {
  convertLeadToStudentRecord,
  LEAD_STATUS_UI_TO_DB,
  mapDbLeadToLead,
  syncLeadFollowupTask,
} from "@/lib/leads/lead-mapper"
import { invalidateCachePrefix } from "@/lib/cache/crm-cache"
import { useLocalVault } from "@/lib/local-vault/vault-context"
import {
  PwButton,
  PwEmptyState,
  PwErrorState,
  PwInput,
  PwModal,
  PwSelect,
  PwStatCardSkeleton,
  PwStatusBadge,
  PwTextarea,
  pwToast,
} from "@/components/design-system"

const DEFAULT_EMPTY_LEAD: Lead = {
  id: "",
  name: "Loading...",
  firstName: "Loading",
  lastName: "",
  avatar: "LD",
  leadCode: "LD-0000",
  course: "—",
  preferredDestination: "—",
  intake: "—",
  qualification: "—",
  leadSource: "Website",
  assignedCounsellor: "Owner",
  status: "New",
  priority: "Medium",
  createdDate: "",
  lastContacted: "—",
  nextFollowUp: "To be scheduled",
  notesCount: 0,
  phone: "",
  email: "",
}

export function LeadDetailClient({ leadId }: { leadId: string }) {
  const router = useRouter()
  const { ensureStudentFolderInVault } = useLocalVault()
  const [lead, setLead] = React.useState<Lead>(DEFAULT_EMPTY_LEAD)
  const [loading, setLoading] = React.useState(true)
  const [loadError, setLoadError] = React.useState<string | null>(null)
  const [notFound, setNotFound] = React.useState(false)

  const [timeline, setTimeline] = React.useState<
    {
      id: string
      stage: string
      title: string
      description: string
      timestamp: string
      actor: string
      completed: boolean
    }[]
  >([])
  const [notes, setNotes] = React.useState<
    {
      id: string
      author: string
      role: string
      content: string
      timestamp: string
      isPinned: boolean
    }[]
  >([])
  const [newNote, setNewNote] = React.useState("")
  const [followupDate, setFollowupDate] = React.useState("")
  const [savingFollowup, setSavingFollowup] = React.useState(false)

  const [showAddTimelineModal, setShowAddTimelineModal] = React.useState(false)
  const [newTimelineTitle, setNewTimelineTitle] = React.useState("")
  const [timelineErr, setTimelineErr] = React.useState<string | null>(null)
  const [savingMilestone, setSavingMilestone] = React.useState(false)

  // Edit Lead Modal
  const [editOpen, setEditOpen] = React.useState(false)
  const [editForm, setEditForm] = React.useState({
    fullName: "",
    phone: "",
    email: "",
    destination: "United Kingdom",
    course: "",
    intake: "",
    city: "",
    qualification: "",
    priority: "medium",
    message: "",
  })
  const [editErrors, setEditErrors] = React.useState<Record<string, string>>({})
  const [savingEdit, setSavingEdit] = React.useState(false)
  const [isSaving, setIsSaving] = React.useState(false)

  const loadLeadWorkspace = React.useCallback(async () => {
    setLoadError(null)
    const supabase = createClient()
    try {
      const [leadRes, notesRes, timelineRes] = await Promise.all([
        supabase.from("leads").select("*, profiles(full_name)").eq("id", leadId).maybeSingle(),
        supabase
          .from("notes")
          .select("*, profiles(full_name, role)")
          .eq("lead_id", leadId)
          .order("is_pinned", { ascending: false })
          .order("created_at", { ascending: false }),
        supabase
          .from("lead_timeline")
          .select("*")
          .eq("lead_id", leadId)
          .order("created_at", { ascending: false }),
      ])

      if (leadRes.error) {
        setLoadError(leadRes.error.message)
        return
      }
      if (!leadRes.data) {
        setNotFound(true)
        return
      }

      const mapped = mapDbLeadToLead(leadRes.data, "LD")
      setLead(mapped)
      setFollowupDate(
        mapped.nextFollowUp && /^\d{4}-\d{2}-\d{2}/.test(mapped.nextFollowUp)
          ? mapped.nextFollowUp.slice(0, 10)
          : ""
      )

      if (timelineRes.data && timelineRes.data.length > 0) {
        setTimeline(
          timelineRes.data.map((t) => ({
            id: t.id,
            stage: t.stage || "Update",
            title: t.title,
            description: t.description || "",
            timestamp: t.created_at ? new Date(t.created_at).toLocaleString("en-IN") : "",
            actor: t.actor_name || "Owner",
            completed: Boolean(t.completed ?? true),
          }))
        )
      } else {
        setTimeline([
          {
            id: "tl-init",
            stage: "Inquiry received",
            title: "Inquiry Submitted",
            description: `Interested in ${mapped.course} for ${mapped.preferredDestination}.`,
            timestamp: mapped.createdDate,
            actor: "Website / CRM",
            completed: true,
          },
        ])
      }

      if (notesRes.error) {
        pwToast.error("Failed to load notes", notesRes.error.message)
      } else if (notesRes.data) {
        setNotes(
          notesRes.data.map((n) => ({
            id: n.id,
            author: n.profiles?.full_name || "Owner",
            role: n.profiles?.role || "Owner",
            content: n.content,
            timestamp: n.created_at ? new Date(n.created_at).toLocaleString("en-IN") : "",
            isPinned: Boolean(n.is_pinned),
          }))
        )
      }
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : "Failed to load lead profile")
    } finally {
      setLoading(false)
    }
  }, [leadId])

  React.useEffect(() => {
    loadLeadWorkspace()
  }, [loadLeadWorkspace])

  const openEditModal = () => {
    setEditForm({
      fullName: lead.name,
      phone: lead.phone,
      email: lead.email,
      destination: lead.preferredDestination || "United Kingdom",
      course: lead.course === "Higher Education" ? "" : lead.course,
      intake: lead.intake === "Upcoming Intake" ? "" : lead.intake,
      city: lead.city || "",
      qualification: lead.qualification === "Graduate" ? "" : lead.qualification,
      priority: lead.priority.toLowerCase(),
      message: lead.message || "",
    })
    setEditErrors({})
    setEditOpen(true)
  }

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    if (editForm.fullName.trim().length < 2) errs.fullName = "Full name is required."
    const digits = editForm.phone.replace(/\D/g, "")
    if (digits.length < 7 || digits.length > 15) {
      errs.phone = "Enter a valid phone number (7–15 digits)."
    }
    if (editForm.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editForm.email.trim())) {
      errs.email = "Enter a valid email address."
    }
    setEditErrors(errs)
    if (Object.keys(errs).length > 0) return

    setSavingEdit(true)
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("leads")
        .update({
          full_name: editForm.fullName.trim(),
          phone: editForm.phone.trim(),
          email: editForm.email.trim() || null,
          destination: editForm.destination,
          course: editForm.course.trim() || null,
          intake: editForm.intake.trim() || null,
          city: editForm.city.trim() || null,
          qualification: editForm.qualification.trim() || null,
          priority: editForm.priority,
          message: editForm.message.trim() || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", lead.id)
      if (error) throw error
      pwToast.success("Lead updated")
      setEditOpen(false)
      await loadLeadWorkspace()
    } catch (err: unknown) {
      pwToast.error("Failed to save lead", err instanceof Error ? err.message : undefined)
    } finally {
      setSavingEdit(false)
    }
  }

  const handleSaveFollowup = async () => {
    if (!lead.id) return
    setSavingFollowup(true)
    try {
      const supabase = createClient()
      const iso = followupDate ? new Date(`${followupDate}T11:30:00+05:30`).toISOString() : null
      const { error } = await supabase
        .from("leads")
        .update({ next_followup_at: iso, updated_at: new Date().toISOString() })
        .eq("id", lead.id)
      if (error) throw error
      await syncLeadFollowupTask(supabase, {
        leadId: lead.id,
        leadName: lead.name,
        dueDateIso: iso,
        priority: lead.priority,
      }).catch(() => {})
      invalidateCachePrefix("leads:")
      invalidateCachePrefix("tasks:")
      invalidateCachePrefix("today:")
      invalidateCachePrefix("sidebar:")
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("pathway_sidebar_refresh"))
      }
      setLead((prev) => ({ ...prev, nextFollowUp: followupDate || "To be scheduled" }))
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

  const handleStatusChange = async (newStatus: LeadStatus) => {
    const previousStatus = lead.status
    setLead((prev) => ({ ...prev, status: newStatus }))
    setIsSaving(true)

    try {
      const supabase = createClient()
      if (newStatus === "Converted to Student") {
        let emailToUse = lead.email
        if (!emailToUse || emailToUse === "Not specified" || !emailToUse.includes("@")) {
          const prompted = window.prompt(
            `Enter a valid email address to convert ${lead.name} into a Student record:`
          )
          if (!prompted) {
            setLead((prev) => ({ ...prev, status: previousStatus }))
            return
          }
          emailToUse = prompted.trim()
        }
        const res = await convertLeadToStudentRecord(supabase, lead, emailToUse)
        pwToast.success(
          res.alreadyExisted
            ? `${lead.name} linked to existing student`
            : `${lead.name} converted to Student`
        )
      } else {
        const { error } = await supabase
          .from("leads")
          .update({
            status: LEAD_STATUS_UI_TO_DB[newStatus] || "new",
            last_contacted_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", lead.id)
        if (error) throw error

        await supabase.from("lead_timeline").insert([
          {
            lead_id: lead.id,
            stage: newStatus,
            title: `Status updated to ${newStatus}`,
            description: `Lead stage changed from ${previousStatus} to ${newStatus}.`,
            actor_name: "Owner",
            completed: true,
          },
        ])
        pwToast.success(`Status saved as ${newStatus}`)
      }
      await loadLeadWorkspace()
    } catch (err: unknown) {
      setLead((prev) => ({ ...prev, status: previousStatus }))
      pwToast.error(
        "Failed to save status",
        err instanceof Error ? err.message : undefined
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleConvertToStudent = async () => {
    setIsSaving(true)
    try {
      const supabase = createClient()
      let emailToUse = lead.email
      if (!emailToUse || emailToUse === "Not specified" || !emailToUse.includes("@")) {
        const prompted = window.prompt(
          `Enter a valid email address to create a Student record for ${lead.name}:`
        )
        if (!prompted) return
        emailToUse = prompted.trim()
      }
      const res = await convertLeadToStudentRecord(supabase, lead, emailToUse)
      const createdFolder = await ensureStudentFolderInVault(lead.name, res.studentId)
      pwToast.success(
        res.alreadyExisted
          ? `${lead.name} linked to existing student`
          : createdFolder
            ? `${lead.name} converted — folder created: ${createdFolder}`
            : `${lead.name} converted to Student`
      )
      router.push(`/students/${res.studentId}`)
    } catch (err: unknown) {
      pwToast.error("Conversion failed", err instanceof Error ? err.message : undefined)
    } finally {
      setIsSaving(false)
    }
  }

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newNote.trim() || !lead.id) return
    setIsSaving(true)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("notes")
        .insert([{ lead_id: lead.id, content: newNote.trim(), is_pinned: false }])
        .select("*, profiles(full_name, role)")
        .single()
      if (error || !data) throw new Error(error?.message || "Failed to save note")

      setNotes((prev) => [
        {
          id: data.id,
          author: data.profiles?.full_name || "Owner",
          role: data.profiles?.role || "Owner",
          content: data.content,
          timestamp: data.created_at ? new Date(data.created_at).toLocaleString("en-IN") : "Just now",
          isPinned: Boolean(data.is_pinned),
        },
        ...prev,
      ])
      setNewNote("")
      pwToast.success("Note saved")
    } catch (err: unknown) {
      pwToast.error("Failed to save note", err instanceof Error ? err.message : undefined)
    } finally {
      setIsSaving(false)
    }
  }

  const handleDeleteLead = async () => {
    if (!window.confirm(`Are you sure you want to delete lead "${lead.name}"?`)) return
    try {
      const supabase = createClient()
      const { error } = await supabase.from("leads").delete().eq("id", lead.id)
      if (error) throw error
      pwToast.success(`Lead "${lead.name}" deleted`)
      router.push("/leads")
    } catch (err: unknown) {
      pwToast.error("Failed to delete lead", err instanceof Error ? err.message : undefined)
    }
  }

  const handleTogglePin = async (noteId: string) => {
    const target = notes.find((n) => n.id === noteId)
    if (!target) return
    const nextPinned = !target.isPinned
    setNotes((prev) => prev.map((n) => (n.id === noteId ? { ...n, isPinned: nextPinned } : n)))

    const supabase = createClient()
    const { error } = await supabase
      .from("notes")
      .update({ is_pinned: nextPinned, updated_at: new Date().toISOString() })
      .eq("id", noteId)
    if (error) {
      setNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, isPinned: target.isPinned } : n))
      )
      pwToast.error("Failed to update pin", error.message)
    }
  }

  const handleDeleteNote = async (noteId: string) => {
    const previous = notes
    setNotes((prev) => prev.filter((n) => n.id !== noteId))
    const supabase = createClient()
    const { error } = await supabase.from("notes").delete().eq("id", noteId)
    if (error) {
      setNotes(previous)
      pwToast.error("Failed to delete note", error.message)
      return
    }
    pwToast.success("Note deleted")
  }

  const handleAddTimeline = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTimelineTitle.trim()) {
      setTimelineErr("Please enter a milestone description.")
      return
    }
    setTimelineErr(null)
    setSavingMilestone(true)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("lead_timeline")
        .insert([
          {
            lead_id: lead.id,
            stage: "Owner Update",
            title: newTimelineTitle.trim(),
            description: "Milestone logged on lead timeline.",
            actor_name: "Owner",
            completed: true,
          },
        ])
        .select("*")
        .single()
      if (error || !data) throw new Error(error?.message || "Failed to save milestone")

      setTimeline((prev) => [
        {
          id: data.id,
          stage: data.stage,
          title: data.title,
          description: data.description || "",
          timestamp: data.created_at ? new Date(data.created_at).toLocaleString("en-IN") : "Just now",
          actor: data.actor_name || "Owner",
          completed: Boolean(data.completed ?? true),
        },
        ...prev.filter((t) => t.id !== "tl-init"),
      ])
      setNewTimelineTitle("")
      setShowAddTimelineModal(false)
      pwToast.success("Milestone logged")
    } catch (err: unknown) {
      setTimelineErr(err instanceof Error ? err.message : "Failed to save milestone")
    } finally {
      setSavingMilestone(false)
    }
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto space-y-6 pb-16">
        <PwStatCardSkeleton />
        <PwStatCardSkeleton />
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="max-w-3xl mx-auto py-12">
        <PwEmptyState
          title="Lead not found"
          description="This enquiry may have been deleted or does not exist."
          actionLabel="Back to Leads"
          onAction={() => router.push("/leads")}
        />
      </div>
    )
  }

  const cleanPhone = (lead.phone || "").replace(/[^0-9]/g, "")

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-16 min-w-0">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <PwButton asChild variant="secondary" size="sm">
            <Link href="/leads">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Leads</span>
            </Link>
          </PwButton>
          <span className="text-[13px] font-medium text-[var(--pw-ink-secondary)] tabular-nums">
            {lead.leadCode} · Created {lead.createdDate || "—"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <PwButton type="button" variant="secondary" size="sm" onClick={openEditModal}>
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit Lead</span>
          </PwButton>
          <PwButton type="button" variant="danger" size="sm" onClick={handleDeleteLead}>
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Delete</span>
          </PwButton>
        </div>
      </div>

      {loadError && <PwErrorState message={loadError} onRetry={loadLeadWorkspace} />}

      {/* Summary Hero Card */}
      <div className="glass-card p-6">
        <div className="relative z-[3] flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-4 min-w-0">
            <div className="h-14 w-14 rounded-full bg-[#E99445] border border-white/50 text-white flex items-center justify-center font-bold text-[18px] shrink-0 shadow-sm">
              {lead.avatar || lead.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[24px] font-bold text-[var(--pw-ink)] leading-tight">
                  {lead.name}
                </h1>
                <PwStatusBadge status={lead.status} />
                <PwStatusBadge
                  status={lead.priority}
                  tone={
                    lead.priority === "Urgent"
                      ? "danger"
                      : lead.priority === "High"
                      ? "orange"
                      : "neutral"
                  }
                />
              </div>
              <p className="text-[14px] text-[var(--pw-ink-secondary)] flex flex-wrap items-center gap-2">
                <strong className="text-[var(--pw-ink)] font-semibold">{lead.course}</strong>
                <span>·</span>
                <span>{lead.preferredDestination}</span>
                <span>·</span>
                <span>Intake {lead.intake}</span>
                <span>·</span>
                <span>Assigned: {lead.assignedCounsellor}</span>
              </p>
            </div>
          </div>

          {/* Action Buttons (Call & WhatsApp prominent) */}
          <div className="flex flex-wrap items-center gap-2">
            {cleanPhone && (
              <>
                <PwButton asChild variant="dark" size="sm">
                  <a href={`tel:${lead.phone}`}>
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Call</span>
                  </a>
                </PwButton>
                <PwButton asChild variant="secondary" size="sm">
                  <a href={`https://wa.me/${cleanPhone}`} target="_blank" rel="noopener noreferrer">
                    <MessageCircle
                      className="h-3.5 w-3.5 text-[var(--pw-success)]"
                      aria-hidden="true"
                    />
                    <span>WhatsApp</span>
                  </a>
                </PwButton>
              </>
            )}
            {lead.email && lead.email !== "Not specified" && (
              <PwButton asChild variant="secondary" size="sm">
                <a href={`mailto:${lead.email}`}>
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Email</span>
                </a>
              </PwButton>
            )}
            {lead.status !== "Converted to Student" ? (
              <PwButton
                type="button"
                variant="primary"
                size="sm"
                loading={isSaving}
                onClick={handleConvertToStudent}
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>Convert to Student</span>
              </PwButton>
            ) : (
              <PwStatusBadge status="Converted to Student" />
            )}
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-6">
          {/* Contact & Demographics */}
          <section className="glass-panel p-6">
            <div className="relative z-[3] space-y-4">
            <h2 className="text-[16px] font-semibold text-[var(--pw-ink)]">Contact Information</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-[13px]">
              <div>
                <p className="text-[12px] text-[var(--pw-ink-secondary)]">Phone</p>
                <p className="font-semibold text-[var(--pw-ink)] mt-0.5 tabular-nums">
                  {lead.phone || "—"}
                </p>
              </div>
              <div>
                <p className="text-[12px] text-[var(--pw-ink-secondary)]">Email</p>
                <p className="font-medium text-[var(--pw-ink)] mt-0.5 truncate">
                  {lead.email || "—"}
                </p>
              </div>
              <div>
                <p className="text-[12px] text-[var(--pw-ink-secondary)]">City / Origin</p>
                <p className="font-medium text-[var(--pw-ink)] mt-0.5 inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[var(--pw-ink-muted)]" aria-hidden="true" />
                  {lead.city || lead.country || "India"}
                </p>
              </div>
              <div>
                <p className="text-[12px] text-[var(--pw-ink-secondary)]">Qualification</p>
                <p className="font-medium text-[var(--pw-ink)] mt-0.5">
                  {lead.qualification || "—"}
                </p>
              </div>
              <div>
                <p className="text-[12px] text-[var(--pw-ink-secondary)]">Test / Score</p>
                <p className="font-medium text-[var(--pw-ink)] mt-0.5">
                  {lead.englishScore || lead.gpaOrScore || "—"}
                </p>
              </div>
              <div>
                <p className="text-[12px] text-[var(--pw-ink-secondary)]">Lead Source</p>
                <p className="font-medium text-[var(--pw-ink)] mt-0.5">{lead.leadSource}</p>
              </div>
            </div>
            {lead.message && (
              <div className="glass-pill p-4 rounded-[14px] text-[13px]">
                <p className="text-[12px] font-semibold text-[var(--pw-ink)] mb-1">Enquiry Message</p>
                <p className="text-[var(--pw-ink-secondary)] leading-relaxed">{lead.message}</p>
              </div>
            )}
            </div>
          </section>

          {/* Activity History */}
          <section className="glass-panel p-6">
            <div className="relative z-[3] space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-[16px] font-semibold text-[var(--pw-ink)]">Activity History</h2>
                <p className="text-[12px] text-[var(--pw-ink-secondary)]">
                  Chronological progress from enquiry intake onward
                </p>
              </div>
              <PwButton
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setTimelineErr(null)
                  setShowAddTimelineModal(true)
                }}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Milestone</span>
              </PwButton>
            </div>

            <div className="relative pl-5 space-y-5 before:absolute before:left-[6px] before:top-2 before:bottom-2 before:w-0.5 before:bg-[var(--pw-border)]">
              {timeline.map((item) => (
                <div key={item.id} className="relative">
                  <span className="absolute -left-[20px] top-1.5 h-3 w-3 rounded-full bg-[#E99445] ring-4 ring-white/80" />
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[14px] font-semibold text-[var(--pw-ink)]">{item.title}</p>
                    <span className="text-[12px] text-[var(--pw-ink-secondary)] tabular-nums shrink-0">
                      {item.timestamp}
                    </span>
                  </div>
                  {item.description && (
                    <p className="text-[13px] text-[var(--pw-ink-secondary)] mt-0.5">
                      {item.description}
                    </p>
                  )}
                  <p className="text-[11px] text-[var(--pw-ink-muted)] mt-1">
                    Logged by {item.actor}
                  </p>
                </div>
              ))}
            </div>
            </div>
          </section>
        </div>

        {/* Right Column: Stage, Next Follow-up & Notes */}
        <div className="space-y-6">
          <section className="glass-panel p-5">
            <div className="relative z-[3] space-y-4">
            <h2 className="text-[15px] font-semibold text-[var(--pw-ink)]">Stage &amp; Next Follow-up</h2>
            <PwSelect
              label="Pipeline status"
              value={lead.status}
              disabled={isSaving}
              onChange={(e) => handleStatusChange(e.target.value as LeadStatus)}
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

            <div className="pt-3 border-t border-[var(--pw-border)] space-y-2.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-[var(--pw-ink)] flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-[var(--pw-orange)]" aria-hidden="true" />
                  Next Follow-up
                </span>
                <span className="text-[var(--pw-ink-secondary)] tabular-nums">
                  {lead.nextFollowUp}
                </span>
              </div>
              <div className="flex gap-2">
                <PwInput
                  type="date"
                  aria-label="Next follow-up date"
                  value={followupDate}
                  onChange={(e) => setFollowupDate(e.target.value)}
                />
                <PwButton
                  type="button"
                  variant="dark"
                  size="md"
                  loading={savingFollowup}
                  onClick={handleSaveFollowup}
                >
                  Save
                </PwButton>
              </div>
            </div>
            </div>
          </section>

          {/* Notes */}
          <section className="glass-panel p-5">
            <div className="relative z-[3] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-[var(--pw-ink)] flex items-center gap-1.5">
                <FileText className="h-4 w-4 text-[var(--pw-orange)]" aria-hidden="true" />
                Notes ({notes.length})
              </h2>
            </div>

            <form onSubmit={handleAddNote} className="space-y-2.5">
              <PwTextarea
                rows={3}
                placeholder="Add call summary, guidance notes, or follow-up reminder..."
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
              />
              <div className="flex justify-end">
                <PwButton type="submit" variant="primary" size="sm" loading={isSaving}>
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Post Note</span>
                </PwButton>
              </div>
            </form>

            {notes.length === 0 ? (
              <p className="text-[12px] text-[var(--pw-ink-secondary)] text-center py-4 italic">
                No notes recorded yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {notes
                  .sort((a, b) => (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0))
                  .map((note) => (
                    <div
                      key={note.id}
                      className={`p-3.5 rounded-[18px] border text-[13px] space-y-1.5 ${
                        note.isPinned
                          ? "bg-[#E99445]/16 border-[#E99445]/40"
                          : "glass-pill"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--pw-ink)] text-[12px]">
                          {note.author}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleTogglePin(note.id)}
                            className={`p-1 rounded-[9999px] cursor-pointer ${
                              note.isPinned
                                ? "text-[var(--pw-orange)]"
                                : "text-[var(--pw-ink-muted)] hover:text-[var(--pw-ink)]"
                            }`}
                            title={note.isPinned ? "Unpin note" : "Pin note"}
                            aria-label={note.isPinned ? "Unpin note" : "Pin note"}
                          >
                            <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteNote(note.id)}
                            className="p-1 rounded-[9999px] text-[var(--pw-ink-muted)] hover:text-[var(--pw-danger)] cursor-pointer"
                            title="Delete note"
                            aria-label="Delete note"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                      <p className="text-[var(--pw-ink)] whitespace-pre-wrap leading-relaxed">
                        {note.content}
                      </p>
                      <p className="text-[11px] text-[var(--pw-ink-muted)] tabular-nums">
                        {note.timestamp}
                      </p>
                    </div>
                  ))}
              </div>
            )}
            </div>
          </section>
        </div>
      </div>

      {/* Add Timeline Milestone Modal */}
      <PwModal
        open={showAddTimelineModal}
        onOpenChange={setShowAddTimelineModal}
        title="Add Timeline Milestone"
        description="Log a counselling call, meeting, or submission event."
        footer={
          <>
            <PwButton
              type="button"
              variant="secondary"
              onClick={() => setShowAddTimelineModal(false)}
              disabled={savingMilestone}
            >
              Cancel
            </PwButton>
            <PwButton
              type="submit"
              form="lead-milestone-form"
              variant="primary"
              loading={savingMilestone}
            >
              Save Milestone
            </PwButton>
          </>
        }
      >
        <form id="lead-milestone-form" onSubmit={handleAddTimeline} className="space-y-3">
          <PwInput
            label="Milestone title *"
            placeholder="e.g. Conducted initial profile counselling session"
            value={newTimelineTitle}
            error={timelineErr || undefined}
            onChange={(e) => {
              setNewTimelineTitle(e.target.value)
              if (timelineErr) setTimelineErr(null)
            }}
            autoFocus
          />
        </form>
      </PwModal>

      {/* Edit Lead Modal */}
      <PwModal
        open={editOpen}
        onOpenChange={setEditOpen}
        title="Edit Lead Details"
        size="lg"
        footer={
          <>
            <PwButton
              type="button"
              variant="secondary"
              onClick={() => setEditOpen(false)}
              disabled={savingEdit}
            >
              Cancel
            </PwButton>
            <PwButton type="submit" form="lead-edit-form" variant="primary" loading={savingEdit}>
              Save Changes
            </PwButton>
          </>
        }
      >
        <form id="lead-edit-form" noValidate onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <PwInput
              label="Full name *"
              value={editForm.fullName}
              error={editErrors.fullName}
              onChange={(e) => {
                setEditForm((p) => ({ ...p, fullName: e.target.value }))
                if (editErrors.fullName) setEditErrors((er) => ({ ...er, fullName: "" }))
              }}
            />
            <PwInput
              label="Phone *"
              type="tel"
              value={editForm.phone}
              error={editErrors.phone}
              onChange={(e) => {
                setEditForm((p) => ({ ...p, phone: e.target.value }))
                if (editErrors.phone) setEditErrors((er) => ({ ...er, phone: "" }))
              }}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <PwInput
              label="Email"
              type="email"
              value={editForm.email}
              error={editErrors.email}
              onChange={(e) => {
                setEditForm((p) => ({ ...p, email: e.target.value }))
                if (editErrors.email) setEditErrors((er) => ({ ...er, email: "" }))
              }}
            />
            <PwSelect
              label="Destination"
              value={editForm.destination}
              onChange={(e) => setEditForm((p) => ({ ...p, destination: e.target.value }))}
            >
              <option value="United Kingdom">United Kingdom</option>
              <option value="Canada">Canada</option>
              <option value="United States">United States</option>
              <option value="Australia">Australia</option>
              <option value="Germany">Germany</option>
              <option value="Ireland">Ireland</option>
            </PwSelect>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <PwInput
              label="Course"
              value={editForm.course}
              onChange={(e) => setEditForm((p) => ({ ...p, course: e.target.value }))}
            />
            <PwInput
              label="Intake"
              value={editForm.intake}
              onChange={(e) => setEditForm((p) => ({ ...p, intake: e.target.value }))}
            />
            <PwInput
              label="City"
              value={editForm.city}
              onChange={(e) => setEditForm((p) => ({ ...p, city: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <PwInput
              label="Qualification"
              value={editForm.qualification}
              onChange={(e) => setEditForm((p) => ({ ...p, qualification: e.target.value }))}
            />
            <PwSelect
              label="Priority"
              value={editForm.priority}
              onChange={(e) => setEditForm((p) => ({ ...p, priority: e.target.value }))}
            >
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </PwSelect>
          </div>
          <PwTextarea
            label="Enquiry message"
            rows={3}
            value={editForm.message}
            onChange={(e) => setEditForm((p) => ({ ...p, message: e.target.value }))}
          />
        </form>
      </PwModal>
    </div>
  )
}
