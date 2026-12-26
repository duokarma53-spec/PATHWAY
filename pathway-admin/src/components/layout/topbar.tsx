"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  CalendarPlus,
  HelpCircle,
  IndianRupee,
  Layers,
  LogOut,
  Menu,
  PanelRight,
  Search,
  Settings,
  UserPlus,
} from "lucide-react"
import { useSidebar } from "@/contexts/sidebar-context"
import { useRightSidebar } from "@/contexts/right-sidebar-context"
import { NotificationDropdown } from "./notification-dropdown"
import { CRMQuickActions } from "../actions/crm-quick-actions"
import { PwModal } from "@/components/design-system"
import { useAdminProfile } from "@/lib/profile/use-admin-profile"
import { clearAllCrmCache } from "@/lib/cache/crm-cache"
import { createClient } from "@/lib/supabase/client"
import { SESSION_START_KEY } from "./sidebar"

const GlobalSearchDialog = dynamic(
  () => import("./global-search-dialog").then((m) => m.GlobalSearchDialog),
  { ssr: false }
)

const SECONDARY_MODULES = [
  { label: "Counselling Sessions", href: "/appointments" },
  { label: "Education Updates", href: "/updates" },
  { label: "Staff & Counsellors", href: "/staff" },
  { label: "Documents Vault", href: "/documents" },
  { label: "Communications", href: "/communications" },
  { label: "Audit Logs", href: "/audit-logs" },
  { label: "Website Enquiries", href: "/inquiries" },
  { label: "Consultations", href: "/consultations" },
  { label: "Services & FAQs", href: "/services" },
  { label: "Success Stories", href: "/success-stories" },
  { label: "Blog & Insights", href: "/insights" },
]

export function Topbar() {
  const { setIsOpen } = useSidebar()
  const { setDrawerOpen } = useRightSidebar()
  const [searchOpen, setSearchOpen] = React.useState(false)
  const [helpOpen, setHelpOpen] = React.useState(false)
  const [modulesOpen, setModulesOpen] = React.useState(false)
  const [userMenuOpen, setUserMenuOpen] = React.useState(false)

  const modulesRef = React.useRef<HTMLDivElement>(null)
  const userMenuRef = React.useRef<HTMLDivElement>(null)
  const quickAddBtnRef = React.useRef<HTMLButtonElement>(null)
  const router = useRouter()
  const { profile } = useAdminProfile()

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false)
      }
      if (modulesRef.current && !modulesRef.current.contains(e.target as Node)) {
        setModulesOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault()
        setSearchOpen(true)
        return
      }
      if (e.key === "Escape") {
        setUserMenuOpen(false)
        setModulesOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    window.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [])

  const handleLogout = async () => {
    setUserMenuOpen(false)
    clearAllCrmCache()
    if (typeof window !== "undefined") {
      localStorage.removeItem(SESSION_START_KEY)
    }
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push("/login")
  }

  const initials = (profile.name || "Owner")
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()

  return (
    <>
      <header className="w-full flex items-center justify-center shrink-0 z-30 select-none">
        {/* Centered Floating Top Capsule Toolbar (.glass-toolbar, max-w-[740px], h-10, rounded-full) */}
        <div className="glass-toolbar w-full max-w-[740px] h-10 rounded-full px-1.5 flex items-center justify-between gap-1.5 text-white">
          {/* Left: Mobile Drawer Trigger + 3 Circular Quick-Action Buttons */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setIsOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden size-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <CRMQuickActions
              variant="capsule"
              renderTrigger={(openModal) => (
                <div className="flex items-center gap-1">
                  <button
                    ref={quickAddBtnRef}
                    type="button"
                    onClick={() => openModal("lead")}
                    title="Quick Add Enquiry"
                    aria-label="Quick Add Enquiry"
                    className="size-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  <Link
                    href="/payments?new=1"
                    title="Record Fee Payment"
                    aria-label="Record Fee Payment"
                    className="hidden sm:flex size-8 rounded-full bg-white/15 hover:bg-white/25 items-center justify-center text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
                  >
                    <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>

                  <button
                    type="button"
                    onClick={() => openModal("appointment")}
                    title="Schedule Session"
                    aria-label="Schedule Session"
                    className="hidden sm:flex size-8 rounded-full bg-white/15 hover:bg-white/25 items-center justify-center text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
                  >
                    <CalendarPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            />
          </div>

          {/* Center: Elongated Smoked Search Trigger */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Global search (Ctrl + K)"
            className="flex-1 min-w-0 h-8 rounded-full bg-black/20 hover:bg-black/30 border border-white/15 px-3 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Search className="h-3.5 w-3.5 text-white/75 shrink-0" aria-hidden="true" />
              <span className="text-[12px] text-white/80 truncate">
                Search students, enquiries, applications...
              </span>
            </span>
            <kbd className="hidden sm:inline-flex h-5 items-center rounded-full bg-white/15 px-2 text-[10px] font-medium text-white/90 tabular-nums shrink-0">
              Ctrl K
            </kbd>
          </button>

          {/* Right: Secondary Modules, Notifications, Help, Right Sidebar Toggle, User Avatar */}
          <div className="flex items-center gap-1 shrink-0">
            <div className="relative" ref={modulesRef}>
              <button
                type="button"
                onClick={() => setModulesOpen((v) => !v)}
                aria-label="All CRM modules"
                aria-expanded={modulesOpen}
                title="More modules"
                className="size-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              {modulesOpen && (
                <div
                  role="menu"
                  className="glass-overlay absolute right-0 mt-2 w-56 rounded-[18px] py-1.5 z-50"
                >
                  <p className="px-3.5 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#77736C]">
                    More CRM Modules
                  </p>
                  <div className="max-h-[300px] overflow-y-auto custom-scrollbar px-1.5 space-y-0.5">
                    {SECONDARY_MODULES.map((mod) => (
                      <Link
                        key={mod.href}
                        href={mod.href}
                        role="menuitem"
                        onClick={() => setModulesOpen(false)}
                        className="flex items-center justify-between px-3 py-2 text-[12.5px] font-medium rounded-[10px] text-[#33312E] hover:bg-white/55 transition-colors"
                      >
                        <span>{mod.label}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <NotificationDropdown variant="capsule" />

            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              aria-label="Keyboard shortcuts and help"
              title="Shortcuts & Help"
              className="hidden sm:flex size-8 rounded-full bg-white/15 hover:bg-white/25 items-center justify-center text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
            >
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-label="Toggle right live summary sidebar"
              title="Live Summary Panel"
              className="size-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
            >
              <PanelRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
                aria-label="Account menu"
                className="size-8 rounded-full bg-[#4A6B65] hover:ring-2 hover:ring-[#E99445]/60 border border-white/35 flex items-center justify-center text-[11px] font-bold text-white transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]"
              >
                {initials}
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  className="glass-overlay absolute right-0 mt-2 w-56 rounded-[18px] py-1.5 z-50"
                >
                  <div className="px-4 py-2.5 border-b border-[#8F8270]/20">
                    <p className="text-[13px] font-semibold text-[#33312E] truncate">
                      {profile.name}
                    </p>
                    <p className="text-[11.5px] text-[#77736C] truncate">
                      {profile.email || profile.role}
                    </p>
                  </div>

                  <div className="p-1.5 space-y-0.5">
                    <Link
                      href="/settings"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 w-full px-3 py-2 text-[13px] font-medium rounded-[10px] text-[#33312E] hover:bg-white/55 transition-colors"
                    >
                      <Settings className="h-4 w-4 text-[#77736C] shrink-0" aria-hidden="true" />
                      <span>Account Settings</span>
                    </Link>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex items-center gap-2.5 w-full px-3 py-2 text-[13px] font-medium rounded-[10px] transition-colors text-left cursor-pointer text-[#B83566] hover:bg-[#C84979]/15"
                    >
                      <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {searchOpen && <GlobalSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />}

      <PwModal
        open={helpOpen}
        onOpenChange={setHelpOpen}
        title="Pathway CRM Quick Guide"
        description="Keyboard shortcuts and workspace controls."
        size="sm"
      >
        <div className="space-y-3 text-[13px] text-[#33312E]">
          <div className="glass-pill rounded-[12px] px-3.5 py-2.5 flex items-center justify-between">
            <span>Global CRM Search</span>
            <kbd className="px-2 py-0.5 rounded-[6px] bg-white/70 border border-[#8F8270]/25 text-[11px] font-semibold">
              Ctrl + K
            </kbd>
          </div>
          <div className="glass-pill rounded-[12px] px-3.5 py-2.5 flex items-center justify-between">
            <span>Close Active Modal / Drawer</span>
            <kbd className="px-2 py-0.5 rounded-[6px] bg-white/70 border border-[#8F8270]/25 text-[11px] font-semibold">
              Esc
            </kbd>
          </div>
          <div className="glass-pill rounded-[12px] px-3.5 py-2.5 flex items-center justify-between">
            <span>Toggle Right Live Summary</span>
            <span className="text-[11.5px] font-medium text-[#77736C]">
              Panel icon in top bar
            </span>
          </div>
        </div>
      </PwModal>
    </>
  )
}
