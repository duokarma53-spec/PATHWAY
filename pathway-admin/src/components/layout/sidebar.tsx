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
  UserCheck,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react"
import { useState, useEffect, useRef } from "react"
import { createClient } from "@/lib/supabase/client"
import { clearAllCrmCache } from "@/lib/cache/crm-cache"
import { useSidebar } from "@/contexts/sidebar-context"
import { PwButton, PwDrawer } from "@/components/design-system"

const SESSION_DURATION_MS = 5 * 60 * 60 * 1000 // 5 hours
const IDLE_TIMEOUT_MS = 30 * 60 * 1000 // 30 minutes inactivity timeout
export const SESSION_START_KEY = "pathway_session_start"

export const SIDEBAR_GROUPS = [
  {
    label: "WORKSPACE",
    items: [
      { name: "Dashboard", href: "/", icon: LayoutDashboard },
      { name: "Enquiries", href: "/leads", icon: Users },
      { name: "Students", href: "/students", icon: GraduationCap },
      { name: "Applications", href: "/applications", icon: FileText },
      { name: "Follow-ups", href: "/tasks", icon: CheckSquare },
      { name: "Sessions", href: "/appointments", icon: Calendar },
    ],
  },
  {
    label: "FINANCE",
    items: [
      { name: "Payments", href: "/payments", icon: CreditCard },
    ],
  },
  {
    label: "MANAGEMENT",
    items: [
      { name: "Universities", href: "/universities", icon: Landmark },
      { name: "Updates", href: "/updates", icon: Newspaper },
      { name: "Team", href: "/staff", icon: UserCheck },
      { name: "Reports", href: "/reports", icon: BarChart3 },
      { name: "Settings", href: "/settings", icon: Settings },
    ],
  },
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
        "rounded-[16px] bg-[#21130E] border border-[rgba(245,238,231,0.16)] shadow-[var(--pw-shadow-overlay)] p-4"
      )}
    >
      <div className="flex items-start gap-3 mb-3">
        <div className="h-9 w-9 rounded-[10px] bg-[rgba(242,138,53,0.15)] border border-[rgba(242,138,53,0.28)] flex items-center justify-center shrink-0">
          <ShieldAlert className="h-4 w-4 text-[#F28A35]" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[14px] font-semibold text-[#F5EEE7] leading-tight">
            Security Reminder
          </p>
          <p className="text-[12px] text-[#B9A99D] mt-1 leading-snug">
            You&apos;ve been logged in for <strong className="text-[#F5EEE7] font-semibold">5 hours</strong>. Please log out and sign back in.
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
  const router = useRouter()
  const { isOpen, setIsOpen, isCollapsed, toggleCollapsed } = useSidebar()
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
    if (!isCollapsed) return
    const rect = el.getBoundingClientRect()
    setTooltip({
      label,
      top: rect.top + rect.height / 2,
      left: rect.right + 10,
    })
  }

  const hideTip = () => setTooltip(null)

  const isRouteActive = (href: string) =>
    pathname === href || (href !== "/" && pathname.startsWith(`${href}/`))

  return (
    <>
      <SecurityReminderBanner onLogout={handleLogout} />

      {/* Desktop Left Sidebar (>= 1024px) */}
      <aside
        aria-label="CRM module navigation"
        className={cn(
          "hidden lg:flex flex-col justify-between shrink-0 border-r border-[rgba(245,238,231,0.08)] bg-[#190F0B]/90 backdrop-blur-md transition-[width] duration-200 select-none z-20",
          isCollapsed ? "w-[68px]" : "w-[228px]"
        )}
      >
        <div className="flex-1 overflow-y-auto custom-scrollbar py-4 px-2.5 space-y-5">
          {SIDEBAR_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              {!isCollapsed && (
                <p className="px-2.5 pb-1 text-[10.5px] font-semibold tracking-[0.09em] uppercase text-[#B9A99D]/75">
                  {group.label}
                </p>
              )}
              <nav aria-label={group.label} className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const active = isRouteActive(item.href)
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch={true}
                      title={isCollapsed ? item.name : undefined}
                      aria-label={item.name}
                      aria-current={active ? "page" : undefined}
                      onMouseEnter={(e) => showTip(item.name, e.currentTarget)}
                      onMouseLeave={hideTip}
                      onFocus={(e) => showTip(item.name, e.currentTarget)}
                      onBlur={hideTip}
                      className={cn(
                        "relative flex items-center rounded-[10px] text-[13.5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A35]",
                        isCollapsed ? "h-10 w-10 mx-auto justify-center" : "gap-2.5 px-2.5 py-2",
                        active
                          ? "bg-[rgba(242,138,53,0.16)] text-[#F5EEE7] font-semibold"
                          : "text-[#B9A99D] hover:bg-[rgba(245,238,231,0.06)] hover:text-[#F5EEE7] font-medium"
                      )}
                    >
                      {active && !isCollapsed && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[#F28A35]"
                        />
                      )}
                      <Icon
                        className={cn(
                          "h-[17px] w-[17px] shrink-0",
                          active ? "text-[#F28A35]" : "text-current"
                        )}
                        aria-hidden="true"
                      />
                      {!isCollapsed && <span className="truncate">{item.name}</span>}
                    </Link>
                  )
                })}
              </nav>
            </div>
          ))}
        </div>

        {/* Bottom Collapse Toggle & Logout */}
        <div className="border-t border-[rgba(245,238,231,0.08)] p-2.5 space-y-1">
          <button
            type="button"
            onClick={toggleCollapsed}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            onMouseEnter={(e) => showTip(isCollapsed ? "Expand sidebar" : "Collapse sidebar", e.currentTarget)}
            onMouseLeave={hideTip}
            onFocus={(e) => showTip(isCollapsed ? "Expand sidebar" : "Collapse sidebar", e.currentTarget)}
            onBlur={hideTip}
            className={cn(
              "flex items-center rounded-[10px] text-[13px] font-medium text-[#B9A99D] hover:bg-[rgba(245,238,231,0.06)] hover:text-[#F5EEE7] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A35]",
              isCollapsed ? "h-10 w-10 mx-auto justify-center" : "w-full gap-2.5 px-2.5 py-2"
            )}
          >
            {isCollapsed ? (
              <ChevronsRight className="h-[17px] w-[17px]" aria-hidden="true" />
            ) : (
              <>
                <ChevronsLeft className="h-[17px] w-[17px] shrink-0" aria-hidden="true" />
                <span>Collapse sidebar</span>
              </>
            )}
          </button>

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
              "flex items-center rounded-[10px] text-[13px] font-medium text-[#B9A99D] hover:bg-[rgba(240,113,103,0.14)] hover:text-[#F07167] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A35]",
              isCollapsed ? "h-10 w-10 mx-auto justify-center" : "w-full gap-2.5 px-2.5 py-2"
            )}
          >
            <LogOut className="h-[17px] w-[17px] shrink-0" aria-hidden="true" />
            {!isCollapsed && <span>Logout</span>}
          </button>
        </div>

        {tooltip && isCollapsed && (
          <div
            role="tooltip"
            style={{ top: tooltip.top, left: tooltip.left }}
            className="fixed -translate-y-1/2 px-2.5 py-1 rounded-[8px] text-[12px] font-medium whitespace-nowrap pointer-events-none z-[120] bg-[#21130E] text-[#F5EEE7] border border-[rgba(245,238,231,0.18)] shadow-[var(--pw-shadow-overlay)]"
          >
            {tooltip.label}
          </div>
        )}
      </aside>

      {/* Mobile & Tablet Drawer (< 1024px) holding ALL grouped navigation */}
      <PwDrawer
        open={isOpen}
        onOpenChange={setIsOpen}
        title="Navigation"
        description="Switch workspaces, finance tools, or account settings."
        width="sm"
        className="lg:hidden bg-[#21130E] text-[#F5EEE7] border-[rgba(245,238,231,0.14)]"
        footer={
          <PwButton type="button" variant="danger" onClick={handleLogout} className="w-full">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Logout</span>
          </PwButton>
        }
      >
        <div className="space-y-5">
          {SIDEBAR_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1.5">
              <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#B9A99D]">
                {group.label}
              </p>
              <nav aria-label={group.label} className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const active = isRouteActive(item.href)
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setIsOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A35]",
                        active
                          ? "bg-[rgba(242,138,53,0.18)] text-[#F5EEE7] font-semibold"
                          : "text-[#B9A99D] hover:bg-[rgba(245,238,231,0.06)] hover:text-[#F5EEE7] font-medium"
                      )}
                    >
                      <Icon
                        className={cn("h-4 w-4 shrink-0", active && "text-[#F28A35]")}
                        aria-hidden="true"
                      />
                      <span>{item.name}</span>
                    </Link>
                  )
                })}
              </nav>
            </div>
          ))}
        </div>
      </PwDrawer>
    </>
  )
}
