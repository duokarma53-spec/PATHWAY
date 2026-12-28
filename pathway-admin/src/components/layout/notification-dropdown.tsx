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
  Send,
  X,
} from "lucide-react"
import { cn } from "@/lib/utils"
import Link from "next/link"
import { createClient } from "@/lib/supabase/client"
import { formatDistanceToNow } from "date-fns"
import {
  disablePushNotifications,
  getPushPermissionState,
  isCurrentDevicePushSubscribed,
  isIosNonStandalone,
  playNotificationSound,
  requestPushPermission,
  syncExistingPushSubscription,
  triggerRemotePush,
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
  const [isSubscribed, setIsSubscribed] = React.useState(false)
  const [deviceCount, setDeviceCount] = React.useState<number | null>(null)
  const [pushPersistent, setPushPersistent] = React.useState<boolean | null>(null)
  const [pushBusy, setPushBusy] = React.useState(false)
  const [testingAlert, setTestingAlert] = React.useState(false)
  const [testFeedback, setTestFeedback] = React.useState<{ ok: boolean; text: string } | null>(null)
  const [iosNeedsInstall, setIosNeedsInstall] = React.useState(false)
  const [, setTick] = React.useState(0)

  React.useEffect(() => {
    setMounted(true)
    setIosNeedsInstall(isIosNonStandalone())
  }, [])

  const refreshPushState = React.useCallback(async () => {
    const status = getPushPermissionState()
    setPushStatus(status)
    const active = await isCurrentDevicePushSubscribed()
    setIsSubscribed(active)
    if (status === "granted" && active) {
      const r = await syncExistingPushSubscription()
      setIsSubscribed(r.subscribed)
      if (typeof r.total === "number") setDeviceCount(r.total)
      if (typeof r.persistent === "boolean") setPushPersistent(r.persistent)
    } else if (status === "granted") {
      const res = await fetch("/api/notifications/subscribe").catch(() => null)
      if (res && res.ok) {
        const data = (await res.json()) as { total?: number; persistent?: boolean }
        if (typeof data.total === "number") setDeviceCount(data.total)
        if (typeof data.persistent === "boolean") setPushPersistent(data.persistent)
      }
    }
  }, [])

  React.useEffect(() => {
    if (isOpen) {
      setTestFeedback(null)
      void refreshPushState()
    }
  }, [isOpen, refreshPushState])

  const handleEnablePush = async () => {
    setPushBusy(true)
    setTestFeedback(null)
    try {
      const granted = await requestPushPermission()
      const status = getPushPermissionState()
      setPushStatus(status)
      if (granted) {
        const active = await isCurrentDevicePushSubscribed()
        setIsSubscribed(active)
        const res = await fetch("/api/notifications/subscribe").catch(() => null)
        if (res && res.ok) {
          const data = (await res.json()) as { total?: number; persistent?: boolean }
          if (typeof data.total === "number") setDeviceCount(data.total)
          if (typeof data.persistent === "boolean") setPushPersistent(data.persistent)
        }
        setTestFeedback({ ok: true, text: "Alerts turned ON for this device." })
      } else {
        setIsSubscribed(false)
        setTestFeedback({
          ok: false,
          text:
            status === "denied"
              ? "Blocked by browser. Allow notifications in site settings."
              : "Permission was not granted.",
        })
      }
    } finally {
      setPushBusy(false)
    }
  }

  const handleDisablePush = async () => {
    setPushBusy(true)
    setTestFeedback(null)
    try {
      await disablePushNotifications()
      setIsSubscribed(false)
      const res = await fetch("/api/notifications/subscribe").catch(() => null)
      if (res && res.ok) {
        const data = (await res.json()) as { total?: number; persistent?: boolean }
        if (typeof data.total === "number") setDeviceCount(data.total)
      } else {
        setDeviceCount((c) => (typeof c === "number" && c > 0 ? c - 1 : 0))
      }
      setTestFeedback({ ok: true, text: "Alerts turned OFF on this device." })
    } finally {
      setPushBusy(false)
    }
  }

  const handleSendTestAlert = async () => {
    setTestingAlert(true)
    setTestFeedback(null)
    try {
      playNotificationSound()
      const result = await triggerRemotePush({
        title: "Pathway CRM Test Alert",
        body: "Push notifications with sound are working on this device.",
        url: "/leads",
        tag: `test-${Date.now()}`,
      })
      if (!result.ok) {
        setTestFeedback({ ok: false, text: result.error || "Could not send test alert." })
      } else if (result.totalSubscribers === 0) {
        setTestFeedback({
          ok: false,
          text: "No devices registered yet. Tap Turn On on your phone first.",
        })
      } else {
        setTestFeedback({
          ok: result.delivered > 0,
          text: `Sent to ${result.delivered} of ${result.totalSubscribers} device(s)${
            result.failed > 0 ? ` (${result.failed} failed)` : ""
          }.`,
        })
      }
    } finally {
      setTestingAlert(false)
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
      setLiveNotifs((prev) =>
        [newNotif, ...prev.filter((n) => n.id !== newNotif.id)].slice(0, 20)
      )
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
      setLiveNotifs((prev) =>
        [newNotif, ...prev.filter((n) => n.id !== newNotif.id)].slice(0, 20)
      )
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
        return <Inbox className="h-4 w-4 text-[#B45D14]" />
      case "lead":
        return <UserPlus className="h-4 w-4 text-[#33312E]" />
      case "followup":
        return <Clock className="h-4 w-4 text-[#B83249]" />
      case "document":
        return <FileText className="h-4 w-4 text-[#2876C5]" />
      case "deadline":
        return <CheckCircle2 className="h-4 w-4 text-[#3B8E3A]" />
      case "payment":
        return <AlertTriangle className="h-4 w-4 text-[#B45D14]" />
      default:
        return <Bell className="h-4 w-4 text-[#77736C]" />
    }
  }

  const statusTone =
    pushStatus === "denied"
      ? "blocked"
      : pushStatus === "unsupported"
        ? "unsupported"
        : isSubscribed
          ? "on"
          : "off"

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
              className="glass-overlay fixed top-16 right-3 sm:right-6 w-[calc(100vw-1.5rem)] sm:w-[410px] max-w-[410px] rounded-[24px] text-[#33312E] z-[9999] overflow-hidden"
              role="dialog"
              aria-label="Notifications panel"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#8F8270]/20 bg-white/30">
                <div className="flex items-center gap-2">
                  <span className="text-[14.5px] font-semibold text-[#33312E]">
                    Notifications
                  </span>
                  {unreadCount > 0 && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-[#E99445]/18 text-[#9A4E10] border border-[#E99445]/35 tabular-nums">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllRead}
                      className="text-[12px] text-[#B45D14] hover:text-[#E99445] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="h-3 w-3" /> Mark all read
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    className="h-7 w-7 rounded-full bg-white/60 border border-[#8F8270]/25 text-[#77736C] hover:text-[#33312E] flex items-center justify-center cursor-pointer"
                    aria-label="Close notifications"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Clear ON / OFF Device Alert Control Card */}
              <div className="px-4 py-3 bg-[#F6EFE4]/70 border-b border-[#8F8270]/18 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={cn(
                        "h-2.5 w-2.5 rounded-full shrink-0",
                        statusTone === "on"
                          ? "bg-[#3B8E3A] ring-4 ring-[#59AD58]/20"
                          : statusTone === "blocked"
                            ? "bg-[#B83249] ring-4 ring-[#B83249]/15"
                            : "bg-[#8F8270]/70"
                      )}
                    />
                    <div className="min-w-0">
                      <p className="text-[12.5px] font-semibold text-[#33312E] leading-tight">
                        {statusTone === "on"
                          ? "Alerts ON (This Device)"
                          : statusTone === "off"
                            ? "Alerts OFF (This Device)"
                            : statusTone === "blocked"
                              ? "Alerts Blocked in Browser"
                              : "Alerts Not Supported"}
                      </p>
                      <p className="text-[11px] text-[#6B665F] leading-tight mt-0.5">
                        {deviceCount !== null && deviceCount > 0
                          ? `${deviceCount} total ${deviceCount === 1 ? "device" : "devices"} subscribed`
                          : "Tap Turn On on each laptop or phone"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                    {statusTone === "on" && (
                      <>
                        <button
                          type="button"
                          disabled={testingAlert || pushBusy}
                          onClick={() => void handleSendTestAlert()}
                          className="inline-flex items-center justify-center gap-1 text-[11.5px] sm:text-[11px] font-semibold px-3 sm:px-2.5 py-1.5 sm:py-1 rounded-full bg-[#33312E] hover:bg-[#4A4640] text-white cursor-pointer disabled:opacity-50"
                        >
                          <Send className="h-3 w-3" />
                          {testingAlert ? "Sending..." : "Test Alert"}
                        </button>
                        <button
                          type="button"
                          disabled={pushBusy}
                          onClick={() => void handleDisablePush()}
                          className="inline-flex items-center justify-center gap-1 text-[11.5px] sm:text-[11px] font-semibold px-3 sm:px-2.5 py-1.5 sm:py-1 rounded-full bg-white/80 border border-[#8F8270]/30 text-[#585651] hover:text-[#33312E] cursor-pointer disabled:opacity-50"
                        >
                          <BellOff className="h-3 w-3" />
                          Turn Off
                        </button>
                      </>
                    )}

                    {statusTone === "off" && (
                      <button
                        type="button"
                        disabled={pushBusy}
                        onClick={() => void handleEnablePush()}
                        className="inline-flex items-center justify-center gap-1 text-[12px] sm:text-[11.5px] font-semibold px-3.5 sm:px-3 py-1.5 sm:py-1 rounded-full bg-[#E99445] hover:bg-[#DF8633] text-white cursor-pointer disabled:opacity-50"
                      >
                        <Bell className="h-3 w-3" />
                        {pushBusy ? "Turning On..." : "Turn On"}
                      </button>
                    )}
                  </div>
                </div>

                {testFeedback && (
                  <p
                    className={cn(
                      "text-[11px] font-medium rounded-[10px] px-2.5 py-1.5",
                      testFeedback.ok
                        ? "bg-[#59AD58]/14 text-[#256D24]"
                        : "bg-[#B83249]/12 text-[#8F2035]"
                    )}
                  >
                    {testFeedback.text}
                  </p>
                )}

                {iosNeedsInstall && (
                  <p className="text-[11px] leading-snug text-[#6B665F]">
                    On iPhone: tap Share → Add to Home Screen, open Pathway from your Home Screen, then tap Turn On.
                  </p>
                )}

                {statusTone === "blocked" && (
                  <p className="text-[11px] leading-snug text-[#8F2035]">
                    Open browser site settings (lock icon near URL) and set Notifications to Allow.
                  </p>
                )}

                {statusTone === "on" && pushPersistent === false && (
                  <p className="text-[11px] leading-snug text-[#8F2035]">
                    Phone sync table is not ready yet. Run supabase-push-subscriptions-migration.sql in Supabase SQL Editor.
                  </p>
                )}
              </div>

              {/* Notifications List (fixed horizontal flex layout — no overlapping block override) */}
              <div className="max-h-[360px] overflow-y-auto custom-scrollbar divide-y divide-[#8F8270]/15">
                {allNotifications.length === 0 ? (
                  <div className="py-10 px-4 text-center flex flex-col items-center justify-center space-y-2">
                    <div className="h-10 w-10 rounded-full bg-white/60 border border-white/70 flex items-center justify-center text-[#77736C]">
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
                        "flex items-start gap-3 px-4 py-3.5 transition-colors text-left relative group",
                        !notif.read
                          ? "bg-[#E99445]/10 hover:bg-[#E99445]/16"
                          : "hover:bg-white/50"
                      )}
                    >
                      {!notif.read && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-0 bottom-0 w-1 bg-[#E99445]"
                        />
                      )}
                      <div className="h-9 w-9 rounded-[12px] bg-white/75 border border-[#8F8270]/20 flex items-center justify-center shrink-0 mt-0.5 group-hover:border-[#E99445] transition-colors">
                        {getIcon(notif.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p
                            className={cn(
                              "text-[12.5px] font-semibold truncate",
                              !notif.read ? "text-[#262420]" : "text-[#585651]"
                            )}
                          >
                            {notif.title}
                          </p>
                          <span className="text-[10.5px] text-[#77736C] shrink-0 whitespace-nowrap">
                            {relativeTime(notif.createdAt)}
                          </span>
                        </div>
                        <p className="text-[12px] text-[#6B665F] mt-0.5 leading-snug line-clamp-2 break-words">
                          {notif.message}
                        </p>
                      </div>
                      {!notif.read && (
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 rounded-full bg-[#E99445] shrink-0 self-center"
                        />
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
