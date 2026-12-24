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
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldAlert,
} from "lucide-react"
import { useState, useEffect, useRef } from "react"
import { Button } from "../ui/button"
import { createClient } from "@/lib/supabase/client"
import { useSidebar } from "@/contexts/sidebar-context"
import { BrandLogo } from "../ui/brand-logo"

const SESSION_DURATION_MS = 5 * 60 * 60 * 1000 // 5 hours
const IDLE_TIMEOUT_MS = 30 * 60 * 1000 // 30 minutes inactivity timeout
export const SESSION_START_KEY = "pathway_session_start"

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
        "fixed bottom-20 left-1/2 -translate-x-1/2 z-[200]",
        "w-[calc(100vw-32px)] max-w-sm",
        "md:bottom-6 md:left-auto md:right-6 md:-translate-x-0",
        "rounded-[8px] bg-[var(--ds-surface)] border border-[var(--ds-border)] shadow-[var(--ds-shadow-overlay)]",
        "p-4"
      )}
    >
      <div className="flex items-start gap-3 mb-3">
        <div className="h-8 w-8 rounded-[4px] bg-[var(--ds-accent-subtle)] border border-[var(--ds-border)] flex items-center justify-center shrink-0">
          <ShieldAlert className="h-4 w-4 text-[var(--ds-accent)]" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[14px] font-semibold text-[var(--ds-text)] leading-tight">
            Security Reminder
          </p>
          <p className="text-[12px] text-[var(--ds-text-secondary)] mt-1 leading-snug">
            You&apos;ve been logged in for <strong className="text-[var(--ds-text)] font-semibold">5 hours</strong>. Please log out and sign back in.
          </p>
        </div>
      </div>
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          onClick={() => {
            localStorage.removeItem(SESSION_START_KEY)
            onLogout()
          }}
          className="flex-1"
        >
          Logout Now
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setDismissed(true)}
        >
          Later
        </Button>
      </div>
    </div>
  )
}

type NavItem = { name: string; href: string; icon: React.ElementType }

const navItems: NavItem[] = [
  { name: "Today", href: "/", icon: LayoutDashboard },
  { name: "Leads", href: "/leads", icon: Users },
  { name: "Students", href: "/students", icon: GraduationCap },
  { name: "Applications", href: "/applications", icon: FileText },
  { name: "Tasks", href: "/tasks", icon: CheckSquare },
  { name: "Appointments", href: "/appointments", icon: Calendar },
  { name: "Payments", href: "/payments", icon: CreditCard },
  { name: "Universities", href: "/universities", icon: Landmark },
  { name: "Reports", href: "/reports", icon: BarChart3 },
  { name: "Updates", href: "/updates", icon: Newspaper },
]

function NavContent({
  collapsed,
  onNavClick,
  onTooltip,
}: {
  collapsed: boolean
  onNavClick?: () => void
  onTooltip?: (tip: { label: string; top: number } | null) => void
}) {
  const pathname = usePathname()

  const showTip = (label: string, el: HTMLElement) => {
    if (!collapsed || !onTooltip) return
    const rect = el.getBoundingClientRect()
    onTooltip({ label, top: rect.top + rect.height / 2 })
  }

  const hideTip = () => {
    if (onTooltip) onTooltip(null)
  }

  const isSettingsActive =
    pathname === "/settings" || pathname.startsWith("/settings/")

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <nav
        aria-label="Main navigation"
        className="flex-1 overflow-y-auto px-2 py-2 flex flex-col gap-0.5 custom-scrollbar"
      >
        {navItems.map((item) => {
          const isActive =
            pathname === item.href ||
            (pathname.startsWith(`${item.href}/`) && item.href !== "/")
          const Icon = item.icon

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => {
                hideTip()
                if (onNavClick) onNavClick()
              }}
              onMouseEnter={(e) => showTip(item.name, e.currentTarget)}
              onMouseLeave={hideTip}
              onFocus={(e) => showTip(item.name, e.currentTarget)}
              onBlur={hideTip}
              title={collapsed ? item.name : undefined}
              aria-label={collapsed ? item.name : undefined}
              className={cn(
                "flex items-center rounded-[4px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)] focus-visible:ring-offset-1",
                collapsed
                  ? "h-9 w-9 mx-auto justify-center"
                  : "h-9 px-3 gap-2.5 text-[14px]",
                isActive
                  ? "bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] font-semibold"
                  : "text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] hover:bg-[var(--ds-bg)] font-medium"
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.name}</span>}
            </Link>
          )
        })}
      </nav>

      {/* Pinned bottom Settings link */}
      <div className="shrink-0 border-t border-[var(--ds-border)] p-2">
        <Link
          href="/settings"
          onClick={() => {
            hideTip()
            if (onNavClick) onNavClick()
          }}
          onMouseEnter={(e) => showTip("Settings", e.currentTarget)}
          onMouseLeave={hideTip}
          onFocus={(e) => showTip("Settings", e.currentTarget)}
          onBlur={hideTip}
          title={collapsed ? "Settings" : undefined}
          aria-label={collapsed ? "Settings" : undefined}
          className={cn(
            "flex items-center rounded-[4px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)] focus-visible:ring-offset-1",
            collapsed
              ? "h-9 w-9 mx-auto justify-center"
              : "h-9 px-3 gap-2.5 text-[14px]",
            isSettingsActive
              ? "bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] font-semibold"
              : "text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] hover:bg-[var(--ds-bg)] font-medium"
          )}
        >
          <Settings className="h-4 w-4 shrink-0" />
          {!collapsed && <span className="truncate">Settings</span>}
        </Link>
      </div>
    </div>
  )
}

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false)
  const [hoveredTooltip, setHoveredTooltip] = useState<{ label: string; top: number } | null>(null)
  const { isOpen, setIsOpen } = useSidebar()
  const router = useRouter()
  const supabase = createClient()

  const handleLogout = async () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(SESSION_START_KEY)
    }
    await supabase.auth.signOut()
    router.push("/login")
  }

  const handleNavClick = () => setIsOpen(false)

  return (
    <>
      <SecurityReminderBanner onLogout={handleLogout} />

      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "relative hidden md:flex flex-col shrink-0 bg-[var(--ds-surface)] border-r border-[var(--ds-border)] transition-all duration-200 z-20",
          collapsed ? "w-[64px]" : "w-[224px]"
        )}
      >
        {/* Header with collapse button fully inside the sidebar */}
        <div
          className={cn(
            "flex h-[56px] shrink-0 items-center border-b border-[var(--ds-border)]",
            collapsed ? "justify-center px-2" : "justify-between px-3"
          )}
        >
          {!collapsed && (
            <Link
              href="/"
              className="flex items-center gap-2.5 min-w-0 rounded-[4px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)]"
            >
              <BrandLogo size="xs" />
              <span className="text-[14px] font-bold text-[var(--ds-text)] truncate">
                Pathway CRM
              </span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => {
              setHoveredTooltip(null)
              setCollapsed(!collapsed)
            }}
            onMouseEnter={(e) => {
              if (!collapsed) return
              const rect = e.currentTarget.getBoundingClientRect()
              setHoveredTooltip({ label: "Expand sidebar", top: rect.top + rect.height / 2 })
            }}
            onMouseLeave={() => setHoveredTooltip(null)}
            onFocus={(e) => {
              if (!collapsed) return
              const rect = e.currentTarget.getBoundingClientRect()
              setHoveredTooltip({ label: "Expand sidebar", top: rect.top + rect.height / 2 })
            }}
            onBlur={() => setHoveredTooltip(null)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="h-8 w-8 shrink-0 rounded-[4px] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)] hover:bg-[var(--ds-bg)] transition-colors flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)]"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <NavContent
          collapsed={collapsed}
          onTooltip={setHoveredTooltip}
        />

        {/* Unclipped fixed tooltip for collapsed rail icons */}
        {collapsed && hoveredTooltip && (
          <div
            role="tooltip"
            style={{ top: hoveredTooltip.top }}
            className="fixed left-[72px] -translate-y-1/2 px-2.5 py-1 rounded-[4px] bg-[var(--ds-text)] text-[var(--ds-surface)] text-[12px] font-medium whitespace-nowrap pointer-events-none z-[120] shadow-[var(--ds-shadow-overlay)]"
          >
            {hoveredTooltip.label}
          </div>
        )}
      </aside>

      {/* Mobile Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Mobile Drawer */}
      <div
        className={cn(
          "fixed top-0 bottom-16 left-0 z-50 w-[260px] flex flex-col bg-[var(--ds-surface)] border-r border-[var(--ds-border)]",
          "transition-transform duration-200 ease-out md:hidden",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-[56px] shrink-0 items-center justify-between px-3 border-b border-[var(--ds-border)]">
          <div className="flex items-center gap-2.5">
            <BrandLogo size="xs" />
            <span className="text-[14px] font-bold text-[var(--ds-text)]">
              Pathway CRM
            </span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => setIsOpen(false)}
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <NavContent
          collapsed={false}
          onNavClick={handleNavClick}
        />
      </div>
    </>
  )
}
