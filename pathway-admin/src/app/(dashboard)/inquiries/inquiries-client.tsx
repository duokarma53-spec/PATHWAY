"use client"

import * as React from "react"
import { NativeSelect } from "@/components/ui/select"
import {
  Inbox,
  Phone,
  MessageCircle,
  CheckCircle2,
  Clock,
  Trash2,
  Search,
  Globe,
  RefreshCw
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { StatusBadge, PriorityBadge } from "@/components/ui/status-badge"
import type { Lead } from "@/lib/crm-types"
import Link from "next/link"
import { toast } from "sonner"
import { createClient } from "@/lib/supabase/client"
import { mapDbLeadToLead } from "@/lib/leads/lead-mapper"
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error"

export function InquiriesClientView() {
  const [inquiries, setInquiries] = React.useState<Lead[]>([])
  const [isLoading, setIsLoading] = React.useState(true)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState("ALL")
  const [destFilter, setDestFilter] = React.useState("ALL")

  // Fetch live leads from Supabase and listen for real-time events
  const loadLiveInquiries = React.useCallback(async () => {
    const supabase = createClient();
    try {
      const { data, error } = await supabase
        .from("leads")
        .select("*, profiles(full_name)")
        .order("created_at", { ascending: false });

      if (error) {
        toast.error(toFriendlyErrorMessage(error, "Failed to load inquiries. Please try again."));
        return;
      }
      if (data !== null) {
        setInquiries(data.map((row) => mapDbLeadToLead(row, "WEB")));
      }
    } catch (err: unknown) {
      toast.error(toFriendlyErrorMessage(err, "Failed to load inquiries. Please try again."));
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadLiveInquiries();

    // Listen to real-time custom event dispatched by LeadNotificationListener
    const handleNewLeadEvent = (e: Event) => {
      const customEvent = e as CustomEvent;
      if (customEvent.detail) {
        const newLeadItem = mapDbLeadToLead(customEvent.detail, "WEB");
        setInquiries((prev) => [newLeadItem, ...prev.filter((p) => p.id !== newLeadItem.id)]);
      }
    };

    window.addEventListener("pathway_new_lead", handleNewLeadEvent);
    return () => {
      window.removeEventListener("pathway_new_lead", handleNewLeadEvent);
    };
  }, [loadLiveInquiries]);


  const handleDeleteInquiry = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete inquiry for "${name}"?`)) {
      return;
    }

    try {
      const supabase = createClient();
      const { error } = await supabase.from("leads").delete().eq("id", id);
      if (error) {
        toast.error(toFriendlyErrorMessage(error, "Failed to delete inquiry. Please try again."));
        return;
      }
      setInquiries((prev) => prev.filter((l) => l.id !== id));
      toast.success(`Inquiry for ${name} deleted`);
    } catch (err: unknown) {
      toast.error(toFriendlyErrorMessage(err, "Failed to delete inquiry. Please try again."));
    }
  };

  const handleCreateTask = async (lead: Lead) => {
    try {
      const supabase = createClient();
      const dueDate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const rawPriority = (lead.priority || "high").toLowerCase();

      const { error } = await supabase.from("tasks").insert([
        {
          title: `Follow up with ${lead.name} (${lead.course})`,
          description: `Follow up regarding ${lead.preferredDestination} inquiry (${lead.phone || lead.email || "No phone/email"})`,
          lead_id: lead.id,
          category: "follow_up",
          priority: ["low", "medium", "high", "urgent"].includes(rawPriority) ? rawPriority : "high",
          due_date: dueDate,
          status: "pending",
        },
      ]);

      if (error) {
        toast.error(toFriendlyErrorMessage(error, "Failed to create follow-up task. Please try again."));
        return;
      }
      toast.success(`Follow-up task saved for ${lead.name}`);
    } catch (err: unknown) {
      toast.error(toFriendlyErrorMessage(err, "Failed to create follow-up task. Please try again."));
    }
  }

  // Filtered inquiries
  const filteredInquiries = inquiries.filter((inq) => {
    const query = searchQuery.toLowerCase().trim();
    const matchSearch =
      !query ||
      inq.name.toLowerCase().includes(query) ||
      inq.email.toLowerCase().includes(query) ||
      inq.phone.includes(query) ||
      inq.course.toLowerCase().includes(query) ||
      inq.preferredDestination.toLowerCase().includes(query);

    const matchStatus =
      statusFilter === "ALL" ||
      (statusFilter === "NEW" && inq.status === "New") ||
      (statusFilter === "CONTACTED" && inq.status === "Contacted") ||
      (statusFilter === "CONVERTED" && inq.status === "Converted to Student");

    const matchDest =
      destFilter === "ALL" ||
      inq.preferredDestination.toLowerCase().includes(destFilter.toLowerCase());

    return matchSearch && matchStatus && matchDest;
  });

  const newCount = inquiries.filter((i) => i.status === "New").length;
  const contactedCount = inquiries.filter((i) => i.status === "Contacted").length;

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-16 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-[var(--ds-text)]">
              Website Inquiries
            </h1>
            <span className="px-2.5 py-0.5 rounded-[4px] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] text-xs font-bold border border-[var(--ds-accent)] flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-full bg-current shrink-0" aria-hidden="true" /> Real-time Feed
            </span>
          </div>
          <p className="text-xs md:text-sm text-[var(--ds-text-secondary)] mt-1">
            Incoming prospective student consultations captured from the public Pathway website.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={loadLiveInquiries}
            className="h-9 px-3.5 text-xs bg-[var(--ds-surface)] text-[var(--ds-text)] hover:bg-[var(--ds-bg)] border-[var(--ds-border)] rounded-[8px] font-medium transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5 mr-1.5 text-[var(--ds-accent)]" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Metric Summary Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)]">
          <p className="text-[11px] text-[var(--ds-text-secondary)] font-semibold">Total Inbound</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-bold text-[var(--ds-text)]">{inquiries.length}</span>
            <span className="text-[11px] text-[var(--ds-text-secondary)]">All-time</span>
          </div>
        </div>

        <div className="p-4 rounded-[8px] bg-[var(--ds-accent-subtle)] border border-[var(--ds-accent)]">
          <p className="text-[11px] text-[var(--ds-accent)] font-semibold">New / Uncontacted</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-bold text-[var(--ds-accent)]">{newCount}</span>
            <span className="text-[11px] font-semibold text-[var(--ds-accent)]/80">Action required</span>
          </div>
        </div>

        <div className="p-4 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)]">
          <p className="text-[11px] text-[var(--ds-text-secondary)] font-semibold">In Progress</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-bold text-[var(--ds-accent)]">{contactedCount}</span>
            <span className="text-[11px] text-[var(--ds-text-secondary)]">Outreach made</span>
          </div>
        </div>

        <div className="p-4 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)]">
          <p className="text-[11px] text-[var(--ds-text-secondary)] font-semibold">Response SLA</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-2xl font-bold text-[var(--ds-success)]">&lt; 2 hrs</span>
            <span className="text-[11px] text-[var(--ds-text-secondary)]">Triage target</span>
          </div>
        </div>
      </div>

      {/* Notification Banner */}
      <div className="p-3.5 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] flex items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-1 rounded-[4px] bg-[var(--ds-success-subtle)] text-[var(--ds-success)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          </div>
          <p className="text-[var(--ds-text-secondary)]">
            <strong className="text-[var(--ds-text)]">Live Routing & Deduplication:</strong> Inbound leads are cross-checked for existing phone/email records before generating CRM assignment tasks.
          </p>
        </div>
      </div>

      {/* Filter and Search Toolbar */}
      <div className="rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] p-3 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 w-full sm:min-w-[240px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ds-text-secondary)]" />
          <input
            type="text"
            placeholder="Search inquiries by student name, phone, course, or target country..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-9 pl-9 pr-3 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)] text-xs text-[var(--ds-text)] placeholder:text-[var(--ds-text-secondary)] outline-none focus:border-[var(--ds-accent)]"
          />
        </div>

        {/* Filters */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full md:w-auto">
          <NativeSelect
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 w-full sm:w-auto truncate px-3 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)] text-xs text-[var(--ds-text)] outline-none font-medium cursor-pointer"
          >
            <option value="ALL" className="bg-[var(--ds-bg)] text-[var(--ds-text)]">All Statuses</option>
            <option value="NEW" className="bg-[var(--ds-bg)] text-[var(--ds-text)]">New Only</option>
            <option value="CONTACTED" className="bg-[var(--ds-bg)] text-[var(--ds-text)]">Contacted</option>
            <option value="CONVERTED" className="bg-[var(--ds-bg)] text-[var(--ds-text)]">Converted</option>
          </NativeSelect>

          <NativeSelect
            value={destFilter}
            onChange={(e) => setDestFilter(e.target.value)}
            className="h-9 w-full sm:w-auto truncate px-3 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)] text-xs text-[var(--ds-text)] outline-none font-medium cursor-pointer"
          >
            <option value="ALL" className="bg-[var(--ds-bg)] text-[var(--ds-text)]">All Destinations</option>
            <option value="United Kingdom" className="bg-[var(--ds-bg)] text-[var(--ds-text)]">United Kingdom</option>
            <option value="United States" className="bg-[var(--ds-bg)] text-[var(--ds-text)]">United States</option>
            <option value="Canada" className="bg-[var(--ds-bg)] text-[var(--ds-text)]">Canada</option>
            <option value="Australia" className="bg-[var(--ds-bg)] text-[var(--ds-text)]">Australia</option>
            <option value="Germany" className="bg-[var(--ds-bg)] text-[var(--ds-text)]">Germany</option>
            <option value="Ireland" className="bg-[var(--ds-bg)] text-[var(--ds-text)]">Ireland</option>
          </NativeSelect>
        </div>
      </div>

      {/* Loading Skeleton */}
      {isLoading && (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-36 rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] animate-pulse" />
          ))}
        </div>
      )}

      {/* Inquiries Feed Cards */}
      {!isLoading && filteredInquiries.length === 0 ? (
        <div className="border border-dashed border-[var(--ds-border)] bg-[var(--ds-surface)] p-12 text-center rounded-[8px]">
          <div className="flex flex-col items-center justify-center gap-3">
            <div className="h-12 w-12 rounded-[8px] bg-[var(--ds-accent-subtle)] border border-[var(--ds-accent)] flex items-center justify-center text-[var(--ds-accent)]">
              <Inbox className="h-6 w-6" />
            </div>
            <h3 className="text-base font-bold text-[var(--ds-text)]">No inquiries matching filter</h3>
            <p className="text-xs text-[var(--ds-text-secondary)] max-w-sm">
              {searchQuery || statusFilter !== "ALL" || destFilter !== "ALL"
                ? "Try clearing filters or search terms to inspect more inbound inquiries."
                : "All inquiries have been processed or cleared. New web form submissions will appear here in real-time."}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredInquiries.map((inq) => {
            const isNew = inq.status === "New"

            return (
              <div
                key={inq.id}
                className={`rounded-[8px] border transition-all duration-200 p-5 space-y-4 relative overflow-hidden ${
                  isNew
                    ? "border-[var(--ds-accent)] bg-[var(--ds-bg)]"
                    : "border-[var(--ds-border)] bg-[var(--ds-surface)] hover:border-[var(--ds-border)]"
                }`}
              >
                {/* Header row: Avatar, Name, Reference, Badges */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <div className="h-11 w-11 rounded-[8px] bg-[var(--ds-accent-subtle)] border border-[var(--ds-accent)] flex items-center justify-center font-extrabold text-xs text-[var(--ds-accent)] shrink-0">
                      {inq.avatar || inq.name.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          href={`/leads/${inq.id}`}
                          className="text-base font-bold text-[var(--ds-text)] hover:text-[var(--ds-accent)] transition-colors"
                        >
                          {inq.name}
                        </Link>
                        {isNew && (
                          <span className="px-2 py-0.5 rounded-[4px] text-[10px] font-bold bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] border border-[var(--ds-accent)]">
                            NEW INQUIRY
                          </span>
                        )}
                        <span className="text-xs tabular-nums font-semibold px-2 py-0.5 rounded-[4px] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] border border-[var(--ds-accent)]">
                          {inq.leadCode}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--ds-text-secondary)] mt-0.5" suppressHydrationWarning>
                        Received on {inq.createdDate} via Pathway Website Form
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <StatusBadge status={inq.status} />
                    <PriorityBadge priority={inq.priority} />
                  </div>
                </div>

                {/* Submitted Message Box */}
                <div className="p-3.5 rounded-[8px] bg-[var(--ds-bg)] border border-[var(--ds-border)] text-xs space-y-1">
                  <span className="text-[11px] font-bold text-[var(--ds-text-secondary)]">Student Message & Goals:</span>
                  <p className="text-[var(--ds-text-secondary)] italic font-sans leading-relaxed">
                    &ldquo;{inq.message || `Interested in enrolling for ${inq.course} in ${inq.preferredDestination} for ${inq.intake} intake.`}&rdquo;
                  </p>
                </div>

                {/* Bottom Bar: Quick metadata & action buttons */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[var(--ds-border)] text-xs">
                  <div className="flex flex-wrap items-center gap-3 text-[var(--ds-text-secondary)]">
                    <span>Target: <strong className="text-[var(--ds-text)]">{inq.course}</strong></span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Globe className="h-3.5 w-3.5 text-[var(--ds-accent)]" />
                      <strong className="text-[var(--ds-text)]">{inq.preferredDestination}</strong>
                    </span>
                    <span>•</span>
                    <span>Phone: <strong className="text-[var(--ds-text)] tabular-nums">{inq.phone}</strong></span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {inq.phone && (
                      <>
                        <a
                          href={`https://wa.me/${inq.phone.replace(/[^0-9]/g, "")}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-8 px-2.5 rounded-[8px] text-xs font-semibold bg-[var(--ds-success-subtle)] hover:bg-[var(--ds-success-subtle)] text-[var(--ds-success)] border border-[var(--ds-border)] flex items-center gap-1.5 transition-colors"
                          title="Message on WhatsApp"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">WhatsApp</span>
                        </a>

                        <a
                          href={`tel:${inq.phone}`}
                          className="h-8 px-2.5 rounded-[8px] text-xs font-semibold bg-[var(--ds-bg)] hover:bg-[var(--ds-accent-subtle)] text-[var(--ds-text)] border border-[var(--ds-border)] flex items-center gap-1.5 transition-colors"
                          title="Call student"
                        >
                          <Phone className="h-3.5 w-3.5 text-[var(--ds-accent)]" />
                          <span className="hidden sm:inline">Call</span>
                        </a>
                      </>
                    )}

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleCreateTask(inq)}
                      className="h-8 text-xs rounded-[8px] bg-[var(--ds-bg)] hover:bg-[var(--ds-accent-subtle)] border-[var(--ds-border)] text-[var(--ds-text)]"
                    >
                      <Clock className="h-3.5 w-3.5 mr-1 text-[var(--ds-accent)]" /> + Task
                    </Button>

                    <Button
                      size="sm"
                      asChild
                      className="h-8 text-xs rounded-[8px] bg-[var(--ds-accent)] hover:bg-[var(--ds-accent-hover)] text-white font-semibold"
                    >
                      <Link href={`/leads/${inq.id}`}>
                        Open Profile &rarr;
                      </Link>
                    </Button>

                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteInquiry(inq.id, inq.name)}
                      className="h-8 w-8 p-0 text-[var(--ds-text-secondary)] hover:text-[var(--ds-danger)] hover:bg-[var(--ds-danger-subtle)] rounded-[8px] transition-colors"
                      title="Delete inquiry"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
