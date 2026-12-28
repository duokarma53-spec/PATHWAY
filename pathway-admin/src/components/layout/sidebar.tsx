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
  FolderOpen,
  BarChart3,
  Settings,
  LogOut,
  ShieldAlert,
  Download,
  MonitorSmartphone,
  MoreVertical,
  Share2,
  PlusSquare,
} from "lucide-react"
import { useState, useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { createClient } from "@/lib/supabase/client"
import { clearAllCrmCache } from "@/lib/cache/crm-cache"
import { useSidebar } from "@/contexts/sidebar-context"
import { BrandLogo } from "@/components/ui/brand-logo"
import { PwButton, PwDrawer, PwModal, pwToast } from "@/components/design-system"
import { usePWAInstall } from "@/hooks/use-pwa-install"

const SESSION_DURATION_MS = 5 * 60 * 60 * 1000 // 5 hours
const IDLE_TIMEOUT_MS = 30 * 60 * 1000 // 30 minutes inactivity timeout
export const SESSION_START_KEY = "pathway_session_start"

export const PRIMARY_CAPSULE_ITEMS = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Enquiries", href: "/leads", icon: Users },
  { name: "Students", href: "/students", icon: GraduationCap },
  { name: "Applications", href: "/applications", icon: FileText },
  { name: "Documents", href: "/documents", icon: FolderOpen },
  { name: "Follow-ups", href: "/tasks", icon: CheckSquare },
  { name: "Payments", href: "/payments", icon: CreditCard },
  { name: "Reports", href: "/reports", icon: BarChart3 },
  { name: "Settings", href: "/settings", icon: Settings },
] as const

export const SIDEBAR_GROUPS = [
  {
    label: "WORKSPACE",
    items: [
      { name: "Dashboard", href: "/", icon: LayoutDashboard },
      { name: "Enquiries", href: "/leads", icon: Users },
      { name: "Students", href: "/students", icon: GraduationCap },
      { name: "Applications", href: "/applications", icon: FileText },
      { name: "Documents", href: "/documents", icon: FolderOpen },
      { name: "Follow-ups", href: "/tasks", icon: CheckSquare },
      { name: "Sessions", href: "/appointments", icon: Calendar },
    ],
  },
  {
    label: "FINANCE",
    items: [{ name: "Payments", href: "/payments", icon: CreditCard }],
  },
  {
    label: "MANAGEMENT",
    items: [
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
        "glass-overlay rounded-[20px] p-4"
      )}
    >
      <div className="flex items-start gap-3 mb-3">
        <div className="h-9 w-9 rounded-[12px] bg-[#E99445]/20 border border-[#E99445]/40 flex items-center justify-center shrink-0">
          <ShieldAlert className="h-4 w-4 text-[#B45D14]" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[14px] font-semibold text-[#33312E] leading-tight">
            Security Reminder
          </p>
          <p className="text-[12px] text-[#77736C] mt-1 leading-snug">
            You&apos;ve been logged in for <strong className="text-[#33312E] font-semibold">5 hours</strong>. Please log out and sign back in.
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
  const { isOpen, setIsOpen } = useSidebar()
  const { isHydrated, isInstalled, isInstallable, isIOS, isAndroid, installApp } = usePWAInstall()
  const [tooltip, setTooltip] = useState<{ label: string; top: number; left: number } | null>(null)
  const [showInstallModal, setShowInstallModal] = useState(false)

  const handleInstallClick = async () => {
    setTooltip(null)
    setIsOpen(false)
    if (isInstallable) {
      const accepted = await installApp()
      if (accepted) {
        pwToast.success("Pathway CRM installed! You can launch it in full view anytime.")
      } else {
        pwToast.info("Install cancelled. Click Install App in the sidebar anytime.")
      }
      return
    }
    setShowInstallModal(true)
  }

  const showInstallOption = isHydrated && !isInstalled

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

      {/* Desktop Floating Left Vertical Capsule (.glass-capsule, 58px wide, max-h 650px) */}
      <aside
        aria-label="CRM module navigation"
        className="hidden lg:flex flex-col items-center justify-between self-center w-[58px] max-h-[650px] h-fit shrink-0 glass-capsule rounded-full py-3 select-none z-20"
      >
        {/* Top Consultancy Brand Mark */}
        <Link
          href="/"
          title="Pathway Education CRM"
          aria-label="Pathway Dashboard"
          className="mb-2.5 flex items-center justify-center size-9 rounded-full bg-white/60 border border-white/75 shadow-sm hover:scale-105 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
        >
          <BrandLogo size="xs" className="border-0 bg-transparent p-0 rounded-full" />
        </Link>

        {/* 9 Primary Module Icons */}
        <nav aria-label="Primary CRM navigation" className="flex flex-col items-center gap-1.5">
          {PRIMARY_CAPSULE_ITEMS.map((item) => {
            const Icon = item.icon
            const active = isRouteActive(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                aria-label={item.name}
                aria-current={active ? "page" : undefined}
                onMouseEnter={(e) => showTip(item.name, e.currentTarget)}
                onMouseLeave={hideTip}
                onFocus={(e) => showTip(item.name, e.currentTarget)}
                onBlur={hideTip}
                className={cn(
                  "flex items-center justify-center size-9 rounded-[12px] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]",
                  active
                    ? "bg-[#E99445] text-white shadow-[0_6px_16px_rgba(233,148,69,0.42)]"
                    : "text-[#585651] hover:bg-white/45 hover:text-[#33312E]"
                )}
              >
                <Icon className="h-[17px] w-[17px]" strokeWidth={1.7} aria-hidden="true" />
              </Link>
            )
          })}
        </nav>

        {/* Divider + Bottom Quick Controls */}
        <div className="mt-2.5 pt-2.5 border-t border-[#8F8270]/25 flex flex-col items-center gap-1.5">
          <Link
            href="/appointments"
            prefetch={true}
            aria-label="Counselling Sessions"
            onMouseEnter={(e) => showTip("Sessions & Calendar", e.currentTarget)}
            onMouseLeave={hideTip}
            onFocus={(e) => showTip("Sessions & Calendar", e.currentTarget)}
            onBlur={hideTip}
            className={cn(
              "flex items-center justify-center size-9 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]",
              isRouteActive("/appointments")
                ? "bg-[#E99445] text-white shadow-[0_6px_16px_rgba(233,148,69,0.42)]"
                : "text-[#585651] hover:bg-white/45 hover:text-[#33312E]"
            )}
          >
            <Calendar className="h-[16px] w-[16px]" strokeWidth={1.7} aria-hidden="true" />
          </Link>

          {showInstallOption && (
            <button
              type="button"
              aria-label="Install App"
              onClick={handleInstallClick}
              onMouseEnter={(e) => showTip("Install App (Full View)", e.currentTarget)}
              onMouseLeave={hideTip}
              onFocus={(e) => showTip("Install App (Full View)", e.currentTarget)}
              onBlur={hideTip}
              className="flex items-center justify-center size-9 rounded-full bg-white/55 border border-[#E99445]/35 text-[#B45D14] hover:bg-[#E99445] hover:text-white hover:border-[#E99445] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
            >
              <Download className="h-[15px] w-[15px]" strokeWidth={1.8} aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            aria-label="Logout"
            onClick={handleLogout}
            onMouseEnter={(e) => showTip("Logout", e.currentTarget)}
            onMouseLeave={hideTip}
            onFocus={(e) => showTip("Logout", e.currentTarget)}
            onBlur={hideTip}
            className="flex items-center justify-center size-9 rounded-full bg-[#3A3530] text-white hover:bg-[#C84979] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
          >
            <LogOut className="h-[15px] w-[15px]" strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>

        {tooltip &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              role="tooltip"
              style={{ top: tooltip.top, left: tooltip.left }}
              className="fixed -translate-y-1/2 px-3 py-1 rounded-full text-[11.5px] font-medium whitespace-nowrap pointer-events-none z-[120] bg-[#33312E]/95 text-white border border-white/20 shadow-lg"
            >
              {tooltip.label}
            </div>,
            document.body
          )}
      </aside>

      {/* Mobile & Tablet Drawer (< 1024px) holding ALL grouped navigation */}
      <PwDrawer
        open={isOpen}
        onOpenChange={setIsOpen}
        title="Navigation"
        description="Switch CRM modules, finance tools, or account settings."
        width="sm"
        className="lg:hidden"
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
              <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#77736C]">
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
                        "flex items-center gap-3 px-3.5 py-2.5 rounded-[12px] text-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]",
                        active
                          ? "bg-[#E99445] text-white font-semibold shadow-sm"
                          : "text-[#585651] hover:bg-white/50 hover:text-[#33312E] font-medium"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.name}</span>
                    </Link>
                  )
                })}
              </nav>
            </div>
          ))}

          {showInstallOption && (
            <div className="space-y-1.5 pt-2 border-t border-[#8F8270]/20">
              <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#77736C]">
                APP
              </p>
              <button
                type="button"
                onClick={handleInstallClick}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-[12px] text-[14px] font-semibold text-[#B45D14] bg-[#E99445]/12 border border-[#E99445]/30 hover:bg-[#E99445]/20 transition-colors text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
              >
                <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <span className="block leading-tight">Install App</span>
                  <span className="block text-[11.5px] font-normal text-[#6B665F] leading-snug mt-0.5">
                    Open in full-screen app mode anytime
                  </span>
                </div>
              </button>
            </div>
          )}
        </div>
      </PwDrawer>

      <PwModal
        open={showInstallModal}
        onOpenChange={setShowInstallModal}
        title="Install Pathway CRM"
        description="Launch Pathway in its own clean full-screen window with faster loading and alerts."
        size="sm"
        footer={
          <PwButton
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setShowInstallModal(false)}
          >
            Got it
          </PwButton>
        }
      >
        <div className="space-y-3 text-[13px] text-[#4E4A44] leading-relaxed">
          {isIOS ? (
            <div className="rounded-[16px] border border-[#8F8270]/20 bg-white/55 p-4 space-y-2.5">
              <p className="font-semibold text-[#33312E] flex items-center gap-2">
                <MonitorSmartphone className="h-4 w-4 text-[#B45D14] shrink-0" aria-hidden="true" />
                iPhone / iPad (Safari)
              </p>
              <ol className="space-y-2 pl-5 list-decimal text-[12.5px]">
                <li>
                  Tap the <strong className="text-[#33312E] inline-flex items-center gap-1">Share <Share2 className="h-3.5 w-3.5 inline text-[#B45D14]" aria-hidden="true" /></strong> button in Safari.
                </li>
                <li>
                  Scroll down and tap <strong className="text-[#33312E] inline-flex items-center gap-1">Add to Home Screen <PlusSquare className="h-3.5 w-3.5 inline text-[#B45D14]" aria-hidden="true" /></strong>.
                </li>
                <li>
                  Tap <strong className="text-[#33312E]">Add</strong> in the top-right corner.
                </li>
              </ol>
            </div>
          ) : isAndroid ? (
            <div className="rounded-[16px] border border-[#8F8270]/20 bg-white/55 p-4 space-y-2.5">
              <p className="font-semibold text-[#33312E] flex items-center gap-2">
                <MonitorSmartphone className="h-4 w-4 text-[#B45D14] shrink-0" aria-hidden="true" />
                Android (Chrome / Edge)
              </p>
              <ol className="space-y-2 pl-5 list-decimal text-[12.5px]">
                <li>
                  Tap the browser menu <strong className="text-[#33312E] inline-flex items-center"><MoreVertical className="h-3.5 w-3.5 inline" aria-hidden="true" /></strong> in the top-right corner.
                </li>
                <li>
                  Select <strong className="text-[#33312E]">Install app</strong> or <strong className="text-[#33312E]">Add to Home screen</strong>.
                </li>
                <li>
                  Confirm to launch Pathway CRM in full-screen view.
                </li>
              </ol>
            </div>
          ) : (
            <div className="rounded-[16px] border border-[#8F8270]/20 bg-white/55 p-4 space-y-2.5">
              <p className="font-semibold text-[#33312E] flex items-center gap-2">
                <MonitorSmartphone className="h-4 w-4 text-[#B45D14] shrink-0" aria-hidden="true" />
                Desktop (Chrome / Edge)
              </p>
              <ol className="space-y-2 pl-5 list-decimal text-[12.5px]">
                <li>
                  Look for the <strong className="text-[#33312E]">Install</strong> icon on the right side of the address bar.
                </li>
                <li>
                  Or open the browser menu <strong className="text-[#33312E] inline-flex items-center"><MoreVertical className="h-3.5 w-3.5 inline" aria-hidden="true" /></strong> and choose <strong className="text-[#33312E]">Install Pathway Admin CRM</strong> (or <strong className="text-[#33312E]">Cast, save, and share &rarr; Install page as app</strong>).
                </li>
              </ol>
            </div>
          )}

          <p className="text-[12px] text-[#6B665F] px-1">
            Tip: If you previously cancelled the install popup, you can also refresh this page once and click <strong className="text-[#33312E]">Install App</strong> in the sidebar again to reopen the quick prompt.
          </p>
        </div>
      </PwModal>
    </>
  )
}
