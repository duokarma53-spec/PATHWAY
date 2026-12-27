"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import {
  Bell,
  BellOff,
  Check,
  Clock,
  FileText,
  UserPlus,
  Inbox,
  CheckCircle2,
  AlertTriangle,
  X,
} from "lucide-react"
import { cn } from "@/lib/utils"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { formatDistanceToNow } from "date-fns"
import {
  disablePushNotifications,
  getPushPermissionState,
  isIosNonStandalone,
  requestPushPermission,
  syncExistingPushSubscription,
  PushPermissionState,
} from "@/lib/notifications/push-service"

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

export function NotificationDropdown({
  variant = "default",
}: {
  variant?: "default" | "capsule"
}) {
  const [isOpen, setIsOpen] = React.useState(false)
  const [mounted, setMounted] = React.useState(false)
  const dropdownRef = React.useRef<HTMLDivElement>(null)

  const [liveNotifs, setLiveNotifs] = React.useState<LiveNotification[]>([])
  const [readIds, setReadIds] = React.useState<Set<string>>(new Set())
  const [pushStatus, setPushStatus] = React.useState<PushPermissionState>("default")
  const [deviceCount, setDeviceCount] = React.useState<number | null>(null)
  const [pushPersistent, setPushPersistent] = React.useState<boolean | null>(null)
  const [pushBusy, setPushBusy] = React.useState(false)
  const [iosNeedsInstall, setIosNeedsInstall] = React.useState(false)
  const [, setTick] = React.useState(0)

  React.useEffect(() => {
    setMounted(true)
    setIosNeedsInstall(isIosNonStandalone())
  }, [])

  React.useEffect(() => {
    const status = getPushPermissionState()
    setPushStatus(status)
    if (isOpen && status === "granted") {
      void syncExistingPushSubscription().then((r) => {
        if (typeof r.total === "number") setDeviceCount(r.total)
        if (typeof r.persistent === "boolean") setPushPersistent(r.persistent)
      })
    }
  }, [isOpen])

  const handleEnablePush = async () => {
    setPushBusy(true)
    try {
      const granted = await requestPushPermission()
      setPushStatus(getPushPermissionState())
      if (granted) {
        const res = await fetch("/api/notifications/subscribe").catch(() => null)
        if (res && res.ok) {
          const data = (await res.json()) as { total?: number; persistent?: boolean }
          if (typeof data.total === "number") setDeviceCount(data.total)
          if (typeof data.persistent === "boolean") setPushPersistent(data.persistent)
        }
      }
    } finally {
      setPushBusy(false)
    }
  }

  const handleDisablePush = async () => {
    setPushBusy(true)
    try {
      await disablePushNotifications()
      setDeviceCount((c) => (typeof c === "number" && c > 0 ? c - 1 : 0))
    } finally {
      setPushBusy(false)
    }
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
    const timer = setInterval(() => setTick((t) => t + 1), 60000)
    return () => clearInterval(timer)
  }, [])

  React.useEffect(() => {
    const supabase = createClient()

    async function loadRecentLeads() {
      const { data, error } = await supabase
        .from("leads")
        .select("id, full_name, destination, course, created_at")
        .order("created_at", { ascending: false })
        .limit(12)

      if (!error && data) {
        const mapped: LiveNotification[] = data.map((row) => ({
          id: `lead-${row.id}`,
          title: "New Website Inquiry",
          message: `${row.full_name || "Prospective Student"} submitted an inquiry for ${row.course || "Higher Education"} (${row.destination || "Study Abroad"}).`,
          type: "inquiry" as const,
          createdAt: new Date(row.created_at),
          read: false,
          link: "/leads",
        }))
        setLiveNotifs(mapped)
      }
    }

    void loadRecentLeads()

    const onRealtimeNotif = (e: Event) => {
      const detail = (e as CustomEvent).detail as
        | {
            id?: string
            title?: string
            body?: string
            url?: string
            type?: LiveNotification["type"]
            createdAt?: string
          }
        | undefined
      if (!detail || !detail.id) return
      const newNotif: LiveNotification = {
        id: detail.id,
        title: detail.title || "New Alert",
        message: detail.body || "New activity arrived in Pathway CRM.",
        type: detail.type || "inquiry",
        createdAt: new Date(detail.createdAt || Date.now()),
        read: false,
        link: detail.url || "/leads",
      }
      setLiveNotifs((prev) => [newNotif, ...prev.filter((n) => n.id !== newNotif.id)].slice(0, 20))
    }

    const onNewLead = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (!detail) return
      const newNotif: LiveNotification = {
        id: `lead-${detail.id || Date.now()}`,
        title: "New Website Inquiry",
        message: `${detail.full_name || "Prospective Student"} submitted an inquiry for ${detail.course || "Higher Education"} (${detail.destination || "Study Abroad"}).`,
        type: "inquiry",
        createdAt: new Date(detail.created_at || Date.now()),
        read: false,
        link: "/leads",
      }
      setLiveNotifs((prev) => [newNotif, ...prev.filter((n) => n.id !== newNotif.id)].slice(0, 20))
    }

    window.addEventListener("pathway_new_notification", onRealtimeNotif)
    window.addEventListener("pathway_new_lead", onNewLead)

    return () => {
      window.removeEventListener("pathway_new_notification", onRealtimeNotif)
      window.removeEventListener("pathway_new_lead", onNewLead)
    }
  }, [])

  const allNotifications = React.useMemo(() => {
    return liveNotifs
      .map((n) => ({ ...n, read: readIds.has(n.id) }))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  }, [liveNotifs, readIds])

  const unreadCount = allNotifications.filter((n) => !n.read).length

  const markAllRead = () => {
    const allIds = liveNotifs.map((n) => n.id)
    setReadIds(new Set(allIds))
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("pathway_read_notifs", JSON.stringify(allIds))
      } catch {}
    }
  }

  const markItemRead = (id: string) => {
    setReadIds((prev) => {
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
      case "inquiry":
        return <Inbox className="h-4 w-4 text-[var(--ds-warning)]" />
      case "lead":
        return <UserPlus className="h-4 w-4 text-primary" />
      case "followup":
        return <Clock className="h-4 w-4 text-destructive" />
      case "document":
        return <FileText className="h-4 w-4 text-[var(--ds-accent)]" />
      case "deadline":
        return <CheckCircle2 className="h-4 w-4 text-[var(--ds-success)]" />
      case "payment":
        return <AlertTriangle className="h-4 w-4 text-[var(--ds-accent)]" />
      default:
        return <Bell className="h-4 w-4 text-muted-foreground" />
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "relative flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]",
          variant === "capsule"
            ? "size-8 rounded-full bg-white/15 hover:bg-white/25 text-white"
            : "h-9 w-9 rounded-[9999px] border border-[var(--pw-border)] bg-[var(--pw-surface-subtle)] hover:bg-[var(--pw-surface)] text-[var(--pw-ink-secondary)] hover:text-[var(--pw-ink)]"
        )}
        aria-label="View notifications"
      >
        <Bell className="h-3.5 w-3.5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-[#E99445] text-[10px] font-bold text-white tabular-nums shadow-sm">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen &&
        mounted &&
        typeof document !== "undefined" &&
        createPortal(
          <>
            <div
              className="fixed inset-0 bg-[#33312E]/30 backdrop-blur-[3px] z-[9998]"
              onClick={() => setIsOpen(false)}
              aria-hidden="true"
            />

            <div
              ref={dropdownRef}
              className="glass-overlay fixed top-16 right-3 sm:right-6 w-[calc(100vw-1.5rem)] sm:w-[400px] max-w-[400px] rounded-[24px] text-[#33312E] z-[9999] overflow-hidden"
              role="dialog"
              aria-label="Notifications panel"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#8F8270]/20 bg-white/25">
                <div className="flex items-center gap-2">
                  <span className="text-[14px] font-semibold text-[#33312E]">
                    Notifications
                  </span>
                  {unreadCount > 0 && (
                    <span className="text-[11.5px] font-semibold px-2 py-0.5 rounded-full bg-[#E99445]/18 text-[#B45D14] border border-[#E99445]/35 tabular-nums">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllRead}
                      className="text-[12px] text-[#B45D14] hover:text-[#E99445] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="h-3 w-3" /> Mark all read
                    </button>
                  )}
                  <button
                    onClick={() => setIsOpen(false)}
                    className="h-7 w-7 rounded-full bg-white/55 border border-[#8F8270]/25 text-[#77736C] hover:text-[#33312E] flex items-center justify-center ml-1 cursor-pointer"
                    aria-label="Close notifications"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Laptop & Phone Push Alert Control Bar */}
              <div className="px-4 py-2.5 bg-white/20 border-b border-[#8F8270]/15 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full shrink-0",
                        pushStatus === "granted"
                          ? "bg-[#59AD58]"
                          : pushStatus === "denied"
                            ? "bg-[#9E2955]"
                            : "bg-[#E99445]"
                      )}
                    />
                    <span className="text-[12px] font-medium text-[#33312E] truncate">
                      {pushStatus === "granted"
                        ? deviceCount && deviceCount > 0
                          ? `Device Alerts Active (${deviceCount} ${deviceCount === 1 ? "device" : "devices"})`
                          : "Device Alerts Active"
                        : pushStatus === "denied"
                          ? "Blocked in Browser Settings"
                          : pushStatus === "unsupported"
                            ? "Alerts Not Supported Here"
                            : "Turn On Laptop & Phone Alerts"}
                    </span>
                  </div>

                  {pushStatus === "granted" ? (
                    <button
                      type="button"
                      disabled={pushBusy}
                      onClick={() => void handleDisablePush()}
                      className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white/60 border border-[#8F8270]/25 text-[#585651] hover:text-[#33312E] cursor-pointer disabled:opacity-50"
                    >
                      <BellOff className="h-3 w-3" /> Off
                    </button>
                  ) : pushStatus === "default" ? (
                    <button
                      type="button"
                      disabled={pushBusy}
                      onClick={() => void handleEnablePush()}
                      className="shrink-0 text-[11.5px] font-semibold px-3 py-1 rounded-full bg-[#E99445] text-white cursor-pointer disabled:opacity-50"
                    >
                      {pushBusy ? "Enabling..." : "Turn On"}
                    </button>
                  ) : null}
                </div>

                {iosNeedsInstall && (
                  <p className="text-[11px] leading-snug text-[#6B665F]">
                    On iPhone, tap Share → Add to Home Screen, then open Pathway and tap Turn On.
                  </p>
                )}

                {pushStatus === "granted" && pushPersistent === false && (
                  <p className="text-[11px] leading-snug text-[#9E2955]">
                    Phone sync table is not set up yet. Run supabase-push-subscriptions-migration.sql in Supabase once to deliver alerts across devices.
                  </p>
                )}
              </div>

              {/* Notifications List */}
              <div className="max-h-[380px] overflow-y-auto custom-scrollbar divide-y divide-[#8F8270]/15">
                {allNotifications.length === 0 ? (
                  <div className="py-10 px-4 text-center flex flex-col items-center justify-center space-y-2">
                    <div className="h-10 w-10 rounded-full bg-white/50 border border-white/60 flex items-center justify-center text-[#77736C]">
                      <Inbox className="h-5 w-5" />
                    </div>
                    <p className="text-xs font-semibold text-[#33312E]">
                      No notifications right now
                    </p>
                    <p className="text-[11px] text-[#77736C]">
                      New enquiries, tasks, sessions, and payments will appear here live.
                    </p>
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
                          ? "bg-[#E99445]/10 hover:bg-[#E99445]/15"
                          : "hover:bg-white/40"
                      )}
                    >
                      {!notif.read && (
                        <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-[#E99445]" />
                      )}
                      <div className="p-2 rounded-[12px] bg-white/60 border border-white/70 shrink-0 mt-0.5 group-hover:border-[#E99445] transition-colors">
                        {getIcon(notif.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <p
                            className={cn(
                              "text-xs font-semibold truncate",
                              !notif.read ? "text-[#33312E]" : "text-[#585651]"
                            )}
                          >
                            {notif.title}
                          </p>
                          <span className="text-[11px] text-[#77736C] shrink-0 whitespace-nowrap">
                            {relativeTime(notif.createdAt)}
                          </span>
                        </div>
                        <p className="text-[12px] text-[#77736C] mt-0.5 leading-relaxed line-clamp-2">
                          {notif.message}
                        </p>
                      </div>
                      {!notif.read && (
                        <div className="h-2 w-2 rounded-full bg-[#E99445] shrink-0 self-center" />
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
