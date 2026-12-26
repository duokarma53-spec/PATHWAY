"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Search, Menu, Settings, LogOut, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { useSidebar } from "@/contexts/sidebar-context"
import { NotificationDropdown } from "./notification-dropdown"
import { CRMQuickActions } from "../actions/crm-quick-actions"
import { BrandLogo } from "../ui/brand-logo"
import { PwButton } from "@/components/design-system"
import { useAdminProfile } from "@/lib/profile/use-admin-profile"
import { clearAllCrmCache } from "@/lib/cache/crm-cache"
import { createClient } from "@/lib/supabase/client"
import { SESSION_START_KEY } from "./sidebar"

const GlobalSearchDialog = dynamic(
  () => import("./global-search-dialog").then((m) => m.GlobalSearchDialog),
  { ssr: false }
)

export function Topbar() {
  const { isCollapsed, toggleCollapsed, setIsOpen } = useSidebar()
  const [searchOpen, setSearchOpen] = React.useState(false)
  const [userMenuOpen, setUserMenuOpen] = React.useState(false)
  const userMenuRef = React.useRef<HTMLDivElement>(null)
  const router = useRouter()
  const { profile } = useAdminProfile()

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false)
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
      <header className="w-full shrink-0 z-30 border-b border-[rgba(245,238,231,0.08)] bg-[#190F0B]/95 backdrop-blur-md px-3 sm:px-5 select-none">
        <div className="flex h-[56px] items-center justify-between gap-3">
          {/* Left: Hamburger Menu + Pathway Logo + Title */}
          <div className="flex items-center gap-2.5 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => setIsOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden h-9 w-9 rounded-[10px] border border-[rgba(245,238,231,0.14)] bg-[#21130E] hover:bg-[#2B1912] text-[#F5EEE7] inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A35]"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={toggleCollapsed}
              aria-label={isCollapsed ? "Expand sidebar navigation" : "Collapse sidebar navigation"}
              aria-pressed={isCollapsed}
              title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden lg:inline-flex h-9 w-9 rounded-[10px] border border-[rgba(245,238,231,0.14)] bg-[#21130E] hover:bg-[#2B1912] text-[#F5EEE7] items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A35]"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-[10px] px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A35]"
            >
              <BrandLogo size="xs" />
              <span className="text-[14.5px] font-semibold tracking-tight text-[#F5EEE7] whitespace-nowrap">
                Pathway CRM
              </span>
            </Link>
          </div>

          {/* Center: Balanced Global Search + Ctrl + K */}
          <div className="hidden md:flex flex-1 justify-center max-w-md mx-auto min-w-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="w-full h-9 flex items-center justify-between gap-3 rounded-[10px] border border-[rgba(245,238,231,0.14)] bg-[#21130E]/90 hover:bg-[#291812] hover:border-[rgba(242,138,53,0.34)] px-3.5 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A35]"
              aria-label="Global search (Ctrl + K)"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Search className="h-4 w-4 text-[#B9A99D] shrink-0" aria-hidden="true" />
                <span className="text-[13px] text-[#B9A99D] truncate">
                  Search students, enquiries, applications, payments...
                </span>
              </span>
              <kbd className="inline-flex h-5 items-center rounded-[6px] border border-[rgba(245,238,231,0.16)] bg-[#140D0A] px-1.5 text-[11px] font-medium text-[#F5EEE7] tabular-nums shrink-0">
                Ctrl + K
              </kbd>
            </button>
          </div>

          {/* Right: Mobile Search, + New Dropdown, Notifications, Profile & Account Dropdown */}
          <div className="flex items-center gap-2 shrink-0">
            <PwButton
              type="button"
              variant="secondary"
              size="icon"
              className="md:hidden h-9 w-9 shrink-0 rounded-[10px]"
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </PwButton>

            <CRMQuickActions />

            <NotificationDropdown />

            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
                aria-label="Account menu"
                className="flex items-center gap-2 h-9 pl-1.5 pr-2.5 rounded-[10px] border border-[rgba(245,238,231,0.16)] bg-[#21130E] hover:bg-[#2B1912] text-[#F5EEE7] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28A35]"
              >
                <span className="h-6 w-6 rounded-[8px] bg-[#F28A35] text-[#140D0A] text-[11px] font-bold flex items-center justify-center shrink-0">
                  {initials}
                </span>
                <span className="hidden sm:inline text-[13px] font-medium max-w-[130px] truncate">
                  {profile.name}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#B9A99D] shrink-0" aria-hidden="true" />
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 rounded-[14px] border border-[rgba(245,238,231,0.16)] bg-[#21130E] text-[#F5EEE7] shadow-[0_20px_44px_-12px_rgba(6,3,2,0.9)] py-1.5 z-50"
                >
                  <div className="px-4 py-2.5 border-b border-[rgba(245,238,231,0.1)]">
                    <p className="text-[13px] font-semibold text-[#F5EEE7] truncate">
                      {profile.name}
                    </p>
                    <p className="text-[12px] text-[#B9A99D] truncate">
                      {profile.email || profile.role}
                    </p>
                  </div>

                  <div className="p-1.5 space-y-0.5">
                    <Link
                      href="/settings"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 w-full px-3 py-2 text-[13px] font-medium rounded-[10px] text-[#F5EEE7] hover:bg-[rgba(245,238,231,0.08)] transition-colors"
                    >
                      <Settings className="h-4 w-4 text-[#B9A99D] shrink-0" aria-hidden="true" />
                      <span>Account Settings</span>
                    </Link>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className={cn(
                        "flex items-center gap-2.5 w-full px-3 py-2 text-[13px] font-medium rounded-[10px] transition-colors text-left cursor-pointer",
                        "text-[#F07167] hover:bg-[rgba(240,113,103,0.14)]"
                      )}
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
    </>
  )
}
