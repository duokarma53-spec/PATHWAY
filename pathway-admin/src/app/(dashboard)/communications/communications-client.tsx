"use client"

import * as React from "react"
import {
  AlertCircle,
  Check,
  Copy,
  Mail,
  MessageCircle,
  Phone,
  Search,
  Users,
} from "lucide-react"
import { COMM_TEMPLATES, type Lead } from "@/lib/crm-types"
import { AiMessageHelperCard } from "@/components/communications/ai-message-helper"
import { createClient } from "@/lib/supabase/client"
import { mapDbLeadToLead } from "@/lib/leads/lead-mapper"
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error"
import {
  PwButton,
  PwEmptyState,
  PwErrorState,
  PwInput,
  PwSkeleton,
  PwStatusBadge,
  PwTextarea,
  pwToast,
} from "@/components/design-system"

export function CommunicationsClientView() {
  const [leadsList, setLeadsList] = React.useState<Lead[]>([])
  const [selectedLead, setSelectedLead] = React.useState<Lead | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [fetchError, setFetchError] = React.useState<string | null>(null)

  const [searchQuery, setSearchQuery] = React.useState("")
  const [channelFilter, setChannelFilter] = React.useState<"all" | "phone" | "email">("all")
  const [copiedId, setCopiedId] = React.useState<string | null>(null)
  const [composedMessage, setComposedMessage] = React.useState("")
  const [selectedChannel, setSelectedChannel] = React.useState<"whatsapp" | "email">("whatsapp")
  const [activeTemplateId, setActiveTemplateId] = React.useState<string | null>(null)

  const loadRealLeads = React.useCallback(async () => {
    setFetchError(null)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("leads")
        .select("*, profiles(full_name)")
        .order("created_at", { ascending: false })

      if (error) {
        setFetchError(toFriendlyErrorMessage(error, "Unable to load leads for outreach."))
        return
      }

      if (data) {
        const mapped = data.map((row) => mapDbLeadToLead(row, "WEB"))
        setLeadsList(mapped)
        setSelectedLead((curr) =>
          curr ? mapped.find((m) => m.id === curr.id) || mapped[0] || null : mapped[0] || null
        )
      }
    } catch (err) {
      setFetchError(toFriendlyErrorMessage(err, "Unable to load leads for outreach."))
    } finally {
      setLoading(false)
    }
  }, [])

  React.useEffect(() => {
    loadRealLeads()
  }, [loadRealLeads])

  const applyTemplateForLead = React.useCallback(
    (tpl: (typeof COMM_TEMPLATES)[0], lead: Lead) => {
      setActiveTemplateId(tpl.id)
      const replaced = tpl.body
        .replace(/{{name}}/g, lead.name || "Student")
        .replace(/{{destination}}/g, lead.preferredDestination || "your preferred destination")
        .replace(/{{course}}/g, lead.course || "your target program")
        .replace(/{{intake}}/g, lead.intake || "the upcoming intake")
        .replace(/{{counsellor}}/g, lead.assignedCounsellor || "Pathway Advisory Team")
        .replace(/{{university}}/g, "your shortlisted university")

      setComposedMessage(replaced)
      const ch = tpl.channel.toLowerCase()
      if (ch.includes("whatsapp") && !ch.includes("email")) {
        setSelectedChannel("whatsapp")
      } else if (ch.includes("email") && !ch.includes("whatsapp")) {
        setSelectedChannel("email")
      }
    },
    []
  )

  const handleApplyTemplate = (tpl: (typeof COMM_TEMPLATES)[0]) => {
    if (!selectedLead) {
      pwToast.warning("Select a recipient lead first")
      return
    }
    applyTemplateForLead(tpl, selectedLead)
    pwToast.success(`Loaded template: ${tpl.name}`)
  }

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
    pwToast.success("Copied to clipboard")
  }

  const handleInsertTag = (tag: string) => {
    if (!selectedLead) return
    let value = tag
    if (tag === "{{name}}") value = selectedLead.name
    if (tag === "{{course}}") value = selectedLead.course
    if (tag === "{{destination}}") value = selectedLead.preferredDestination
    if (tag === "{{intake}}") value = selectedLead.intake
    if (tag === "{{counsellor}}") value = selectedLead.assignedCounsellor
    setComposedMessage((prev) => prev + (prev.length && !prev.endsWith(" ") ? " " : "") + value)
  }

  const handleSend = () => {
    if (!selectedLead) {
      pwToast.error("Please select a recipient first")
      return
    }
    if (!composedMessage.trim()) {
      pwToast.error("Please enter or select a message before dispatching")
      return
    }

    if (selectedChannel === "whatsapp") {
      const cleanPhone = (selectedLead.phone || "").replace(/[^0-9]/g, "")
      if (!cleanPhone) {
        pwToast.error("Selected contact does not have a valid phone number for WhatsApp")
        return
      }
      const encodedMsg = encodeURIComponent(composedMessage)
      window.open(`https://wa.me/${cleanPhone}?text=${encodedMsg}`, "_blank", "noopener,noreferrer")
      pwToast.success("Opened WhatsApp with prefilled message")
    } else {
      if (!selectedLead.email || !selectedLead.email.includes("@")) {
        pwToast.error("Selected contact does not have a valid email address")
        return
      }
      const subject = encodeURIComponent(
        `Pathway Advisory: ${selectedLead.course || "Education Consultation"}`
      )
      const body = encodeURIComponent(composedMessage)
      window.open(
        `mailto:${selectedLead.email}?subject=${subject}&body=${body}`,
        "_blank",
        "noopener,noreferrer"
      )
      pwToast.success("Opened default mail client")
    }
  }

  const filteredLeads = leadsList.filter((lead) => {
    const q = searchQuery.toLowerCase().trim()
    const matchesSearch =
      !q ||
      lead.name.toLowerCase().includes(q) ||
      lead.phone.includes(q) ||
      lead.email.toLowerCase().includes(q) ||
      lead.course.toLowerCase().includes(q) ||
      lead.preferredDestination.toLowerCase().includes(q)

    const matchesChannel =
      channelFilter === "all" ||
      (channelFilter === "phone" && lead.phone && lead.phone !== "Not specified") ||
      (channelFilter === "email" && lead.email && lead.email.includes("@"))

    return matchesSearch && matchesChannel
  })

  const hasPhone = Boolean(selectedLead?.phone && selectedLead.phone !== "Not specified")
  const hasEmail = Boolean(selectedLead?.email && selectedLead.email.includes("@"))

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[var(--pw-ink)]">
            Communications
          </h1>
          <p className="text-[14px] text-[var(--pw-ink-secondary)] mt-0.5">
            Personalized WhatsApp and email outreach using live lead records and approved templates.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <PwStatusBadge status="WhatsApp Link" tone="success" />
          <PwStatusBadge status="Email Link" tone="info" />
        </div>
      </div>

      {fetchError ? (
        <PwErrorState
          title="Could not load lead recipients"
          message={fetchError}
          onRetry={loadRealLeads}
        />
      ) : loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <PwSkeleton className="lg:col-span-5 h-[520px] rounded-[18px]" />
          <PwSkeleton className="lg:col-span-7 h-[520px] rounded-[18px]" />
        </div>
      ) : leadsList.length === 0 ? (
        <PwEmptyState
          icon={Users}
          title="No leads available yet"
          description="Leads will appear here automatically once prospects are added or submit an enquiry."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Recipient Selector */}
          <div className="lg:col-span-5 glass-panel flex flex-col overflow-hidden">
            <div className="relative z-[3] flex flex-col">
            <div className="p-4 border-b border-[#8F8270]/20 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-[15px] font-semibold text-[var(--pw-ink)]">
                    Select Recipient
                  </h2>
                  <p className="text-[12px] text-[var(--pw-ink-muted)]">
                    Pick a lead to personalize messaging
                  </p>
                </div>
                <span className="rounded-full bg-[var(--pw-surface-subtle)] border border-[var(--pw-border)] px-2.5 py-0.5 text-[12px] font-semibold text-[var(--pw-ink)] tabular-nums">
                  {filteredLeads.length}
                </span>
              </div>

              <PwInput
                aria-label="Search recipients"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, phone, or course..."
                leftIcon={<Search className="h-4 w-4" />}
              />

              <div className="flex flex-wrap items-center gap-1.5">
                <PwButton
                  type="button"
                  size="sm"
                  variant={channelFilter === "all" ? "dark" : "secondary"}
                  onClick={() => setChannelFilter("all")}
                >
                  All
                </PwButton>
                <PwButton
                  type="button"
                  size="sm"
                  variant={channelFilter === "phone" ? "dark" : "secondary"}
                  onClick={() => setChannelFilter("phone")}
                >
                  <Phone className="h-3.5 w-3.5" /> Has Phone
                </PwButton>
                <PwButton
                  type="button"
                  size="sm"
                  variant={channelFilter === "email" ? "dark" : "secondary"}
                  onClick={() => setChannelFilter("email")}
                >
                  <Mail className="h-3.5 w-3.5" /> Has Email
                </PwButton>
              </div>
            </div>

            <div className="p-3 space-y-2 max-h-[580px] overflow-y-auto">
              {filteredLeads.length === 0 ? (
                <p className="text-center py-8 px-4 text-[13px] text-[var(--pw-ink-muted)]">
                  No contacts match your filter.
                </p>
              ) : (
                filteredLeads.map((lead) => {
                  const isSelected = selectedLead?.id === lead.id
                  return (
                    <button
                      key={lead.id}
                      type="button"
                      onClick={() => {
                        setSelectedLead(lead)
                        if (activeTemplateId) {
                          const tpl = COMM_TEMPLATES.find((t) => t.id === activeTemplateId)
                          if (tpl) applyTemplateForLead(tpl, lead)
                        }
                      }}
                      className={`w-full text-left p-3.5 rounded-[16px] border transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-[#E99445]/16 border-[#E99445]"
                          : "glass-pill hover:border-[#E99445]/45"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="h-8 w-8 rounded-full bg-[#E99445] text-white flex items-center justify-center font-bold text-[11px] shrink-0">
                            {lead.avatar || lead.name.slice(0, 2).toUpperCase()}
                          </div>
                          <span className="font-semibold text-[13px] text-[var(--pw-ink)] truncate">
                            {lead.name}
                          </span>
                        </div>
                        <span className="text-[11px] tabular-nums font-medium text-[var(--pw-ink-muted)] shrink-0">
                          {lead.leadCode}
                        </span>
                      </div>

                      <p className="text-[12px] text-[var(--pw-ink-secondary)] mt-1.5 truncate">
                        {lead.course} • {lead.preferredDestination}
                      </p>

                      <div className="flex items-center justify-between text-[11px] text-[var(--pw-ink-muted)] mt-1">
                        <span className="tabular-nums">{lead.phone || "No phone"}</span>
                        <div className="flex items-center gap-1.5">
                          {lead.phone && lead.phone !== "Not specified" && (
                            <MessageCircle className="h-3.5 w-3.5 text-[var(--pw-success)]" />
                          )}
                          {lead.email && lead.email.includes("@") && (
                            <Mail className="h-3.5 w-3.5 text-[var(--pw-info)]" />
                          )}
                        </div>
                      </div>
                    </button>
                  )
                })
              )}
            </div>
            </div>
          </div>

          {/* Right Column: Workspace */}
          <div className="lg:col-span-7 space-y-5">
            {selectedLead && (
              <>
                <div className="glass-card p-5">
                  <div className="relative z-[3]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="h-12 w-12 rounded-[14px] bg-[#E99445] border border-white/50 flex items-center justify-center font-bold text-white text-[15px] shrink-0 shadow-sm">
                        {selectedLead.avatar || selectedLead.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-[16px] font-bold text-[var(--pw-ink)] truncate">
                            {selectedLead.name}
                          </h2>
                          <span className="text-[11px] tabular-nums font-medium px-2 py-0.5 rounded-full bg-[var(--pw-surface-subtle)] border border-[var(--pw-border)] text-[var(--pw-ink-secondary)]">
                            {selectedLead.leadCode}
                          </span>
                        </div>
                        <p className="text-[12px] text-[var(--pw-ink-secondary)] mt-0.5 truncate">
                          {selectedLead.course} • {selectedLead.preferredDestination} •{" "}
                          <span className="tabular-nums">{selectedLead.phone || "No phone"}</span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <PwButton
                        type="button"
                        size="sm"
                        variant={selectedChannel === "whatsapp" ? "primary" : "secondary"}
                        onClick={() => setSelectedChannel("whatsapp")}
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                      </PwButton>
                      <PwButton
                        type="button"
                        size="sm"
                        variant={selectedChannel === "email" ? "dark" : "secondary"}
                        onClick={() => setSelectedChannel("email")}
                      >
                        <Mail className="h-3.5 w-3.5" /> Email
                      </PwButton>
                    </div>
                  </div>

                  {selectedChannel === "whatsapp" && !hasPhone && (
                    <div className="mt-4 p-3 rounded-[12px] bg-[var(--pw-warning-soft)] border border-[var(--pw-border)] flex items-center gap-2 text-[12px] text-[var(--pw-warning)]">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>
                        This contact does not have a phone number on file for WhatsApp dispatch.
                      </span>
                    </div>
                  )}
                  {selectedChannel === "email" && !hasEmail && (
                    <div className="mt-4 p-3 rounded-[12px] bg-[var(--pw-warning-soft)] border border-[var(--pw-border)] flex items-center gap-2 text-[12px] text-[var(--pw-warning)]">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      <span>
                        This contact does not have an email address on file for email dispatch.
                      </span>
                    </div>
                  )}
                  </div>
                </div>

                {/* DuoKarma AI Message Helper */}
                <AiMessageHelperCard
                  studentName={selectedLead.name}
                  destination={selectedLead.preferredDestination}
                  course={selectedLead.course}
                  intake={selectedLead.intake}
                  onInsertDraft={(draft) => {
                    setComposedMessage(draft)
                    setActiveTemplateId(null)
                    pwToast.success("Draft inserted into message box")
                  }}
                />

                {/* Templates */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-semibold text-[var(--pw-ink)] flex items-center gap-1.5">
                      <MessageCircle className="h-4 w-4 text-[var(--pw-orange)]" /> Consultancy Templates
                    </span>
                    <span className="text-[12px] text-[var(--pw-ink-muted)]">
                      Click a template to populate
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {COMM_TEMPLATES.map((tpl) => {
                      const isActive = activeTemplateId === tpl.id
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => handleApplyTemplate(tpl)}
                          className={`p-3.5 text-left rounded-[18px] border transition-colors cursor-pointer space-y-1 ${
                            isActive
                              ? "bg-[#E99445]/18 border-[#E99445]"
                              : "glass-pill hover:border-[#E99445]/45"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-semibold text-[var(--pw-ink)]">
                              {tpl.name}
                            </span>
                            <span className="text-[11px] text-[var(--pw-ink-muted)] shrink-0">
                              {tpl.channel}
                            </span>
                          </div>
                          <p className="text-[12px] text-[var(--pw-ink-secondary)] line-clamp-1">
                            {tpl.subject}
                          </p>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Composer */}
                <div className="glass-panel p-5">
                  <div className="relative z-[3] space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-[14px] font-semibold text-[var(--pw-ink)]">
                        Message Editor
                      </h3>
                      <p className="text-[12px] text-[var(--pw-ink-muted)]">
                        Customise greeting, document list, or meeting notes
                      </p>
                    </div>

                    {composedMessage && (
                      <PwButton
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => handleCopy(composedMessage, "preview")}
                      >
                        {copiedId === "preview" ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[var(--pw-success)]" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" /> Copy Text
                          </>
                        )}
                      </PwButton>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-[var(--pw-ink-muted)] font-medium mr-1">Insert field:</span>
                    {["{{name}}", "{{course}}", "{{destination}}", "{{intake}}", "{{counsellor}}"].map(
                      (tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => handleInsertTag(tag)}
                          className="px-2.5 py-1 rounded-full bg-[var(--pw-surface-subtle)] hover:bg-[var(--pw-orange-soft)] text-[var(--pw-ink-secondary)] hover:text-[var(--pw-ink)] border border-[var(--pw-border)] cursor-pointer transition-colors"
                        >
                          +{tag.replace(/[{}]/g, "")}
                        </button>
                      )
                    )}
                  </div>

                  <PwTextarea
                    aria-label="Message body"
                    value={composedMessage}
                    onChange={(e) => setComposedMessage(e.target.value)}
                    placeholder="Select a template above or write a personalized message..."
                    rows={8}
                  />

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[var(--pw-border)]">
                    <div className="text-[12px] text-[var(--pw-ink-muted)] tabular-nums">
                      {composedMessage.length} characters •{" "}
                      {composedMessage.split(/\s+/).filter(Boolean).length} words
                    </div>

                    <PwButton
                      type="button"
                      variant={selectedChannel === "whatsapp" ? "primary" : "dark"}
                      onClick={handleSend}
                      disabled={!composedMessage.trim()}
                    >
                      {selectedChannel === "whatsapp" ? (
                        <>
                          <MessageCircle className="h-4 w-4" /> Open WhatsApp
                        </>
                      ) : (
                        <>
                          <Mail className="h-4 w-4" /> Open Email Client
                        </>
                      )}
                    </PwButton>
                  </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
