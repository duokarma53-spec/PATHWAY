"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  FileText,
  CheckSquare,
  Calendar,
  CreditCard,
  Landmark,
  BarChart3,
  Newspaper,
  Settings,
  LogOut,
  ShieldAlert,
} from "lucide-react"
import { useState, useEffect, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { clearAllCrmCache } from "@/lib/cache/crm-cache"
import { useSidebar } from "@/contexts/sidebar-context"
import { PwButton, PwDrawer } from "@/components/design-system"

const SESSION_DURATION_MS = 5 * 60 * 60 * 1000 // 5 hours
const IDLE_TIMEOUT_MS = 30 * 60 * 1000 // 30 minutes inactivity timeout
export const SESSION_START_KEY = "pathway_session_start"

export const TOP_NAV_ITEMS = [
  { name: "Today", href: "/", icon: LayoutDashboard },
  { name: "Leads", href: "/leads", icon: Users },
  { name: "Students", href: "/students", icon: GraduationCap },
  { name: "Applications", href: "/applications", icon: FileText },
  { name: "Payments", href: "/payments", icon: CreditCard },
  { name: "Reports", href: "/reports", icon: BarChart3 },
] as const

export const RAIL_TOP_ITEMS = [
  { name: "Tasks", href: "/tasks", icon: CheckSquare },
  { name: "Appointments", href: "/appointments", icon: Calendar },
  { name: "Universities", href: "/universities", icon: Landmark },
  { name: "Updates", href: "/updates", icon: Newspaper },
] as const

function SecurityReminderBanner({ onLogout }: { onLogout: () => void }) {
  const [visible, setVisible] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const idleRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    if (typeof window === "undefined") return

    let start = parseInt(localStorage.getItem(SESSION_START_KEY) || "0", 10)
    if (!start || isNaN(start)) {
      start = Date.now()
      localStorage.setItem(SESSION_START_KEY, String(start))
    }

    const elapsed = Date.now() - start
    const remaining = SESSION_DURATION_MS - elapsed

    if (remaining <= 0) {
      setVisible(true)
    } else {
      timerRef.current = setTimeout(() => {
        setVisible(true)
      }, remaining)
    }

    const resetIdle = () => {
      if (idleRef.current) clearTimeout(idleRef.current)
      idleRef.current = setTimeout(() => {
        localStorage.removeItem(SESSION_START_KEY)
        onLogout()
      }, IDLE_TIMEOUT_MS)
    }

    const events = ["mousedown", "keydown", "scroll", "touchstart"] as const
    events.forEach((ev) => window.addEventListener(ev, resetIdle, { passive: true }))
    resetIdle()

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      if (idleRef.current) clearTimeout(idleRef.current)
      events.forEach((ev) => window.removeEventListener(ev, resetIdle))
    }
  }, [onLogout])

  if (!visible || dismissed) return null

  return (
    <div
      className={cn(
        "fixed bottom-4 right-4 z-[200] w-[calc(100vw-32px)] max-w-sm",
        "rounded-[var(--pw-radius-card)] bg-[var(--pw-surface)] border border-[var(--pw-border)] shadow-[var(--pw-shadow-overlay)] p-4"
      )}
    >
      <div className="flex items-start gap-3 mb-3">
        <div className="h-9 w-9 rounded-[9999px] bg-[var(--pw-orange-soft)] border border-[var(--pw-border)] flex items-center justify-center shrink-0">
          <ShieldAlert className="h-4 w-4 text-[var(--pw-orange)]" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[14px] font-semibold text-[var(--pw-ink)] leading-tight">
            Security Reminder
          </p>
          <p className="text-[12px] text-[var(--pw-ink-secondary)] mt-1 leading-snug">
            You&apos;ve been logged in for <strong className="text-[var(--pw-ink)] font-semibold">5 hours</strong>. Please log out and sign back in.
          </p>
        </div>
      </div>
      <div className="flex gap-2">
        <PwButton
          type="button"
          size="sm"
          variant="primary"
          onClick={() => {
            localStorage.removeItem(SESSION_START_KEY)
            onLogout()
          }}
          className="flex-1"
        >
          Logout Now
        </PwButton>
        <PwButton
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setDismissed(true)}
        >
          Later
        </PwButton>
      </div>
    </div>
  )
}

export function Sidebar() {
  const pathname = usePathname()
  const isLiquid = pathname === "/"
  const router = useRouter()
  const { isOpen, setIsOpen } = useSidebar()
  const [tooltip, setTooltip] = useState<{ label: string; top: number; left: number } | null>(null)

  const handleLogout = async () => {
    setTooltip(null)
    setIsOpen(false)
    clearAllCrmCache()
    if (typeof window !== "undefined") {
      localStorage.removeItem(SESSION_START_KEY)
    }
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push("/login")
  }

  const showTip = (label: string, el: HTMLElement) => {
    const rect = el.getBoundingClientRect()
    setTooltip({
      label,
      top: rect.top + rect.height / 2,
      left: rect.right + 12,
    })
  }

  const hideTip = () => setTooltip(null)

  const isRouteActive = (href: string) =>
    pathname === href || (href !== "/" && pathname.startsWith(`${href}/`))

  return (
    <>
      <SecurityReminderBanner onLogout={handleLogout} />

      {/* Desktop Left Icon Rail (>= 1024px) */}
      <aside
        aria-label="Operations icon navigation"
        className="hidden lg:flex flex-col items-center justify-between w-[72px] shrink-0 pl-4 py-4 select-none z-20"
      >
        <div
          className={cn(
            "w-[52px] rounded-[26px] py-2 flex flex-col items-center gap-1.5",
            isLiquid
              ? "pw-liquid-shell-pill"
              : "border border-[var(--pw-border)] bg-[var(--pw-surface)] shadow-[var(--pw-shadow-card)]"
          )}
        >
          {RAIL_TOP_ITEMS.map((item) => {
            const Icon = item.icon
            const active = isRouteActive(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                title={item.name}
                aria-label={item.name}
                aria-current={active ? "page" : undefined}
                onMouseEnter={(e) => showTip(item.name, e.currentTarget)}
                onMouseLeave={hideTip}
                onFocus={(e) => showTip(item.name, e.currentTarget)}
                onBlur={hideTip}
                className={cn(
                  "h-10 w-10 rounded-[9999px] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2",
                  isLiquid
                    ? cn(
                        "focus-visible:ring-[#F4A261]",
                        active
                          ? "bg-[#E8742C] text-[#140D0A]"
                          : "text-[#C9B5A6] hover:bg-[rgba(246,215,176,0.12)] hover:text-[#FBF3EA]"
                      )
                    : cn(
                        "focus-visible:ring-[var(--pw-orange)]",
                        active
                          ? "bg-[var(--pw-ink)] text-white"
                          : "text-[var(--pw-ink-secondary)] hover:bg-[var(--pw-surface-muted)] hover:text-[var(--pw-ink)]"
                      )
                )}
              >
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              </Link>
            )
          })}
        </div>

        <div
          className={cn(
            "w-[52px] rounded-[26px] py-2 flex flex-col items-center gap-1.5",
            isLiquid
              ? "pw-liquid-shell-pill"
              : "border border-[var(--pw-border)] bg-[var(--pw-surface)] shadow-[var(--pw-shadow-card)]"
          )}
        >
          <Link
            href="/settings"
            prefetch={true}
            title="Settings"
            aria-label="Settings"
            aria-current={isRouteActive("/settings") ? "page" : undefined}
            onMouseEnter={(e) => showTip("Settings", e.currentTarget)}
            onMouseLeave={hideTip}
            onFocus={(e) => showTip("Settings", e.currentTarget)}
            onBlur={hideTip}
            className={cn(
              "h-10 w-10 rounded-[9999px] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2",
              isLiquid
                ? cn(
                    "focus-visible:ring-[#F4A261]",
                    isRouteActive("/settings")
                      ? "bg-[#E8742C] text-[#140D0A]"
                      : "text-[#C9B5A6] hover:bg-[rgba(246,215,176,0.12)] hover:text-[#FBF3EA]"
                  )
                : cn(
                    "focus-visible:ring-[var(--pw-orange)]",
                    isRouteActive("/settings")
                      ? "bg-[var(--pw-ink)] text-white"
                      : "text-[var(--pw-ink-secondary)] hover:bg-[var(--pw-surface-muted)] hover:text-[var(--pw-ink)]"
                  )
            )}
          >
            <Settings className="h-[18px] w-[18px]" aria-hidden="true" />
          </Link>

          <button
            type="button"
            title="Logout"
            aria-label="Logout"
            onClick={handleLogout}
            onMouseEnter={(e) => showTip("Logout", e.currentTarget)}
            onMouseLeave={hideTip}
            onFocus={(e) => showTip("Logout", e.currentTarget)}
            onBlur={hideTip}
            className={cn(
              "h-10 w-10 rounded-[9999px] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2",
              isLiquid
                ? "text-[#C9B5A6] hover:bg-[rgba(194,83,28,0.28)] hover:text-[#F4A261] focus-visible:ring-[#F4A261]"
                : "text-[var(--pw-ink-secondary)] hover:bg-[var(--pw-danger-soft)] hover:text-[var(--pw-danger)] focus-visible:ring-[var(--pw-orange)]"
            )}
          >
            <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>

        {tooltip && (
          <div
            role="tooltip"
            style={{ top: tooltip.top, left: tooltip.left }}
            className={cn(
              "fixed -translate-y-1/2 px-3 py-1.5 rounded-[9999px] text-[12px] font-medium whitespace-nowrap pointer-events-none z-[120] shadow-[var(--pw-shadow-overlay)]",
              isLiquid
                ? "bg-[#1E130D] text-[#FBF3EA] border border-[rgba(246,215,176,0.24)]"
                : "bg-[var(--pw-ink)] text-white"
            )}
          >
            {tooltip.label}
          </div>
        )}
      </aside>

      {/* Mobile & Tablet Drawer (< 1024px) holding ALL navigation */}
      <PwDrawer
        open={isOpen}
        onOpenChange={setIsOpen}
        title="Navigation"
        description="Switch workspaces, tools, or account settings."
        width="sm"
        className={cn(
          "lg:hidden",
          isLiquid && "bg-[#1E130D] text-[#FBF3EA] border-[rgba(246,215,176,0.22)]"
        )}
        footer={
          <PwButton
            type="button"
            variant="danger"
            onClick={handleLogout}
            className="w-full"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Logout</span>
          </PwButton>
        }
      >
        <div className="space-y-6">
          <div className="space-y-1.5">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--pw-ink-muted)]">
              Workspace
            </p>
            <nav aria-label="Workspace navigation" className="space-y-1">
              {TOP_NAV_ITEMS.map((item) => {
                const Icon = item.icon
                const active = isRouteActive(item.href)
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 px-3.5 py-2.5 rounded-[14px] text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pw-orange)]",
                      active
                        ? isLiquid
                          ? "bg-[#E8742C] text-[#140D0A] font-semibold"
                          : "bg-[var(--pw-ink)] text-white font-semibold"
                        : "text-[var(--pw-ink-secondary)] hover:bg-[var(--pw-surface-subtle)] hover:text-[var(--pw-ink)]"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.name}</span>
                  </Link>
                )
              })}
            </nav>
          </div>

          <div className="space-y-1.5 pt-4 border-t border-[var(--pw-border)]">
            <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--pw-ink-muted)]">
              Operations &amp; Account
            </p>
            <nav aria-label="Operations navigation" className="space-y-1">
              {RAIL_TOP_ITEMS.map((item) => {
                const Icon = item.icon
                const active = isRouteActive(item.href)
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 px-3.5 py-2.5 rounded-[14px] text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pw-orange)]",
                      active
                        ? isLiquid
                          ? "bg-[#E8742C] text-[#140D0A] font-semibold"
                          : "bg-[var(--pw-ink)] text-white font-semibold"
                        : "text-[var(--pw-ink-secondary)] hover:bg-[var(--pw-surface-subtle)] hover:text-[var(--pw-ink)]"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.name}</span>
                  </Link>
                )
              })}

              <Link
                href="/settings"
                onClick={() => setIsOpen(false)}
                aria-current={isRouteActive("/settings") ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 px-3.5 py-2.5 rounded-[14px] text-[14px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pw-orange)]",
                  isRouteActive("/settings")
                    ? isLiquid
                      ? "bg-[#E8742C] text-[#140D0A] font-semibold"
                      : "bg-[var(--pw-ink)] text-white font-semibold"
                    : "text-[var(--pw-ink-secondary)] hover:bg-[var(--pw-surface-subtle)] hover:text-[var(--pw-ink)]"
                )}
              >
                <Settings className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Settings</span>
              </Link>
            </nav>
          </div>
        </div>
      </PwDrawer>
    </>
  )
}
