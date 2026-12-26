"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { Bell, Check, Clock, FileText, UserPlus, Inbox, CheckCircle2, AlertTriangle, X } from "lucide-react"
import { cn } from "@/lib/utils"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { formatDistanceToNow } from "date-fns"

interface LiveNotification {
  id: string
  title: string
  message: string
  type: "inquiry" | "lead" | "followup" | "document" | "deadline" | "payment"
  createdAt: Date
  read: boolean
  link: string
}

function relativeTime(date: Date): string {
  try {
    return formatDistanceToNow(date, { addSuffix: true })
  } catch {
    return "just now"
  }
}

import {
  getPushPermissionState,
  requestPushPermission,
  sendTestPhoneNotification,
  PushPermissionState,
} from "@/lib/notifications/push-service"

// Only real live notifications from Supabase
export function NotificationDropdown() {
  const [isOpen, setIsOpen] = React.useState(false)
  const [mounted, setMounted] = React.useState(false)
  const dropdownRef = React.useRef<HTMLDivElement>(null)

  const [liveNotifs, setLiveNotifs] = React.useState<LiveNotification[]>([])
  const [readIds, setReadIds] = React.useState<Set<string>>(new Set())
  const [pushStatus, setPushStatus] = React.useState<PushPermissionState>("default")
  // Tick every 60s to refresh relative times
  const [, setTick] = React.useState(0)

  React.useEffect(() => {
    setMounted(true)
  }, [])

  React.useEffect(() => {
    setPushStatus(getPushPermissionState())
  }, [isOpen])

  const handleEnablePush = async () => {
    const granted = await requestPushPermission()
    setPushStatus(granted ? "granted" : "denied")
  }

  const handleTestPush = async () => {
    await sendTestPhoneNotification()
  }

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    window.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [])

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = JSON.parse(localStorage.getItem("pathway_read_notifs") || "[]")
        if (Array.isArray(saved) && saved.length > 0) {
          setReadIds(new Set(saved))
        }
      } catch {}
    }
    const timer = setInterval(() => setTick(t => t + 1), 60000)
    return () => clearInterval(timer)
  }, [])

  React.useEffect(() => {
    const supabase = createClient()

    async function loadRecentLeads() {
      const { data, error } = await supabase
        .from("leads")
        .select("id, full_name, destination, course, created_at")
        .order("created_at", { ascending: false })
        .limit(10)

      if (!error && data) {
        const mapped: LiveNotification[] = data.map((row) => ({
          id: `lead-${row.id}`,
          title: "New Website Inquiry",
          message: `${row.full_name || "Prospective Student"} submitted an inquiry for ${row.course || "Higher Education"} (${row.destination || "Study Abroad"}).`,
          type: "inquiry" as const,
          createdAt: new Date(row.created_at),
          read: false,
          link: "/inquiries",
        }))
        setLiveNotifs(mapped)
      }
    }

    loadRecentLeads()

    const channel = supabase
      .channel("notif_leads_realtime")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "leads" },
        (payload) => {
          const row = payload.new as { id: string; full_name: string; destination: string; course: string; created_at: string }
          const newNotif: LiveNotification = {
            id: `lead-${row.id}`,
            title: "New Website Inquiry",
            message: `${row.full_name || "Prospective Student"} submitted an inquiry for ${row.course || "Higher Education"} (${row.destination || "Study Abroad"}).`,
            type: "inquiry",
            createdAt: new Date(row.created_at || Date.now()),
            read: false,
            link: "/inquiries",
          }
          setLiveNotifs((prev) => [newNotif, ...prev.filter(n => n.id !== newNotif.id)])
        }
      )
      .subscribe()

    const handleWindowEvent = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (!detail) return
      const newNotif: LiveNotification = {
        id: `lead-${detail.id || Date.now()}`,
        title: "New Website Inquiry",
        message: `${detail.full_name || "Prospective Student"} submitted an inquiry for ${detail.course || "Higher Education"} (${detail.destination || "Study Abroad"}).`,
        type: "inquiry",
        createdAt: new Date(detail.created_at || Date.now()),
        read: false,
        link: "/inquiries",
      }
      setLiveNotifs((prev) => [newNotif, ...prev.filter(n => n.id !== newNotif.id)])
    }
    window.addEventListener("pathway_new_lead", handleWindowEvent)

    return () => {
      supabase.removeChannel(channel)
      window.removeEventListener("pathway_new_lead", handleWindowEvent)
    }
  }, [])

  const allNotifications = React.useMemo(() => {
    return liveNotifs
      .map(n => ({ ...n, read: readIds.has(n.id) }))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  }, [liveNotifs, readIds])

  const unreadCount = allNotifications.filter(n => !n.read).length

  const markAllRead = () => {
    const allIds = liveNotifs.map(n => n.id)
    setReadIds(new Set(allIds))
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("pathway_read_notifs", JSON.stringify(allIds))
      } catch {}
    }
  }

  const markItemRead = (id: string) => {
    setReadIds(prev => {
      const next = new Set([...prev, id])
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("pathway_read_notifs", JSON.stringify(Array.from(next)))
        } catch {}
      }
      return next
    })
  }

  const getIcon = (type: LiveNotification["type"]) => {
    switch (type) {
      case "inquiry":  return <Inbox className="h-4 w-4 text-[var(--ds-warning)]" />
      case "lead":     return <UserPlus className="h-4 w-4 text-primary" />
      case "followup": return <Clock className="h-4 w-4 text-destructive" />
      case "document": return <FileText className="h-4 w-4 text-[var(--ds-accent)]" />
      case "deadline": return <CheckCircle2 className="h-4 w-4 text-[var(--ds-success)]" />
      case "payment":  return <AlertTriangle className="h-4 w-4 text-[var(--ds-accent)]" />
      default:         return <Bell className="h-4 w-4 text-muted-foreground" />
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative h-9 w-9 rounded-[9999px] border border-[var(--pw-border)] bg-[var(--pw-surface-subtle)] hover:bg-[var(--pw-surface)] text-[var(--pw-ink-secondary)] hover:text-[var(--pw-ink)] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pw-orange)]"
        aria-label="View notifications"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-[9999px] bg-[var(--pw-orange)] text-[10px] font-bold text-[var(--pw-orange-ink)] tabular-nums">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && mounted && typeof document !== "undefined" && createPortal(
        <>
          <div
            className="fixed inset-0 bg-[#140D0A]/60 backdrop-blur-[2px] z-[9998]"
            onClick={() => setIsOpen(false)}
            aria-hidden="true"
          />

          <div
            ref={dropdownRef}
            className="fixed top-20 right-3 sm:right-6 w-[calc(100vw-1.5rem)] sm:w-[400px] max-w-[400px] rounded-[28px] border border-[rgba(246,215,176,0.28)] bg-[#1E130D] text-[#FBF3EA] shadow-[inset_0_1.5px_0_rgba(251,243,234,0.28),0_28px_60px_-16px_rgba(8,4,2,0.94)] z-[9999] overflow-hidden"
            role="dialog"
            aria-label="Notifications panel"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-[rgba(246,215,176,0.14)] bg-[rgba(20,13,10,0.55)]">
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-semibold text-[#FBF3EA]">Notifications</span>
                {unreadCount > 0 && (
                  <span className="text-[12px] font-semibold px-2 py-0.5 rounded-[9999px] bg-[rgba(232,116,44,0.2)] text-[#F4A261] border border-[rgba(244,162,97,0.3)] tabular-nums">
                    {unreadCount} new
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    onClick={markAllRead}
                    className="text-[12px] text-[#F4A261] hover:text-[#F6D7B0] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="h-3 w-3" /> Mark all read
                  </button>
                )}
                <button
                  onClick={() => setIsOpen(false)}
                  className="h-7 w-7 rounded-[9999px] bg-[rgba(20,13,10,0.68)] border border-[rgba(246,215,176,0.22)] text-[#C9B5A6] hover:text-[#FBF3EA] flex items-center justify-center ml-1 cursor-pointer"
                  aria-label="Close notifications"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Mobile Phone Push Notification Action Bar */}
            <div className="px-4 py-2.5 bg-[rgba(20,13,10,0.42)] border-b border-[rgba(246,215,176,0.12)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className={cn(
                  "h-2 w-2 rounded-full shrink-0",
                  pushStatus === "granted" ? "bg-[#F4A261]" : "bg-[#F6D7B0]"
                )} />
                <span className="text-[12px] font-medium text-[#FBF3EA] truncate">
                  {pushStatus === "granted" ? "Phone Alerts Active" : "Get Phone Push Alerts"}
                </span>
              </div>

              {pushStatus === "granted" ? (
                <button
                  type="button"
                  onClick={handleTestPush}
                  className="shrink-0 text-[12px] font-semibold px-3 py-1 rounded-[9999px] bg-[rgba(244,162,97,0.18)] text-[#F6D7B0] border border-[rgba(246,215,176,0.26)] cursor-pointer"
                  title="Send a sample notification to your phone"
                >
                  Send Test Alert
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleEnablePush}
                  className="shrink-0 text-[12px] font-semibold px-3 py-1 rounded-[9999px] bg-[linear-gradient(155deg,#F6D7B0_0%,#F4A261_30%,#E8742C_100%)] text-[#140D0A] cursor-pointer"
                >
                  Turn On
                </button>
              )}
            </div>

            {/* Notifications List */}
            <div className="max-h-[380px] overflow-y-auto custom-scrollbar divide-y divide-[rgba(246,215,176,0.1)] bg-[#1E130D]">
              {allNotifications.length === 0 ? (
                <div className="py-10 px-4 text-center flex flex-col items-center justify-center space-y-2">
                  <div className="h-10 w-10 rounded-[9999px] bg-[rgba(246,215,176,0.1)] border border-[rgba(246,215,176,0.2)] flex items-center justify-center text-[#F6D7B0]">
                    <Inbox className="h-5 w-5" />
                  </div>
                  <p className="text-xs font-semibold text-[#FBF3EA]">No notifications right now</p>
                  <p className="text-[11px] text-[#C9B5A6]">New website inquiries and lead updates will appear here live.</p>
                </div>
              ) : (
                allNotifications.map((notif) => (
                  <Link
                    key={notif.id}
                    href={notif.link}
                    onClick={() => {
                      markItemRead(notif.id)
                      setIsOpen(false)
                    }}
                    className={cn(
                      "flex items-start gap-3 p-3.5 transition-all text-left block relative group",
                      !notif.read
                        ? "bg-[rgba(232,116,44,0.09)] hover:bg-[rgba(232,116,44,0.14)]"
                        : "hover:bg-[rgba(246,215,176,0.05)]"
                    )}
                  >
                    {!notif.read && (
                      <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-[#E8742C]" />
                    )}
                    <div className="p-2 rounded-[12px] bg-[rgba(20,13,10,0.68)] border border-[rgba(246,215,176,0.18)] shrink-0 mt-0.5 group-hover:border-[#F4A261] transition-colors">
                      {getIcon(notif.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <p className={cn("text-xs font-semibold truncate", !notif.read ? "text-[#FBF3EA]" : "text-[#C9B5A6]")}>
                          {notif.title}
                        </p>
                        <span className="text-[12px] text-[#C9B5A6] shrink-0 whitespace-nowrap">
                          {relativeTime(notif.createdAt)}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#C9B5A6] mt-0.5 leading-relaxed line-clamp-2">
                        {notif.message}
                      </p>
                    </div>
                    {!notif.read && (
                      <div className="h-2 w-2 rounded-full bg-[#E8742C] shrink-0 self-center" />
                    )}
                  </Link>
                ))
              )}
            </div>
          </div>
        </>,
        document.body
      )}
    </>
  )
}
