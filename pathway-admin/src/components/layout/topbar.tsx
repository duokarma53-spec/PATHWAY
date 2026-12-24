"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Search, Menu, Settings, LogOut, ChevronDown } from "lucide-react"
import { Button } from "../ui/button"
import { useSidebar } from "@/contexts/sidebar-context"
import { GlobalSearchDialog } from "./global-search-dialog"
import { NotificationDropdown } from "./notification-dropdown"
import { CRMQuickActions } from "../actions/crm-quick-actions"
import { BrandLogo } from "../ui/brand-logo"
import { useAdminProfile } from "@/lib/profile/use-admin-profile"
import { createClient } from "@/lib/supabase/client"
import { SESSION_START_KEY } from "./sidebar"

export function Topbar() {
  const { setIsOpen } = useSidebar()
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
      <header className="flex h-[56px] items-center justify-between bg-[var(--ds-surface)] border-b border-[var(--ds-border)] px-4 md:px-6 z-20 shrink-0 select-none gap-3">
        {/* Left: Mobile menu + Global Search */}
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="md:hidden h-9 w-9 shrink-0"
            onClick={() => setIsOpen(true)}
            aria-label="Open sidebar menu"
          >
            <Menu className="h-5 w-5" />
          </Button>

          <div className="flex md:hidden items-center gap-2 shrink-0">
            <BrandLogo size="xs" />
            <span className="text-[14px] font-bold text-[var(--ds-text)]">
              Pathway
            </span>
          </div>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="hidden md:flex w-full max-w-[300px] h-9 items-center gap-2.5 bg-[var(--ds-bg)] hover:bg-[var(--ds-surface)] border border-[var(--ds-border)] px-3 rounded-[4px] text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)]"
            aria-label="Global search (Ctrl+K)"
          >
            <Search className="h-4 w-4 text-[var(--ds-text-secondary)] shrink-0" />
            <span className="text-[14px] text-[var(--ds-text-secondary)] flex-1 truncate">
              Search...
            </span>
            <kbd className="inline-flex h-5 items-center rounded-[4px] border border-[var(--ds-border)] bg-[var(--ds-surface)] px-1.5 text-[12px] font-medium text-[var(--ds-text-secondary)] tabular-nums shrink-0">
              Ctrl K
            </kbd>
          </button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="md:hidden h-9 w-9 shrink-0 ml-auto"
            onClick={() => setSearchOpen(true)}
            aria-label="Search"
          >
            <Search className="h-4 w-4" />
          </Button>
        </div>

        {/* Right: Single "New" button, Notifications, User menu */}
        <div className="flex items-center gap-2 shrink-0">
          <CRMQuickActions />

          <NotificationDropdown />

          {/* User Menu Dropdown */}
          <div className="relative" ref={userMenuRef}>
            <button
              type="button"
              onClick={() => setUserMenuOpen((prev) => !prev)}
              aria-expanded={userMenuOpen}
              aria-haspopup="menu"
              aria-label="User menu"
              className="flex items-center gap-2 h-9 px-2 rounded-[4px] border border-[var(--ds-border)] bg-[var(--ds-surface)] hover:bg-[var(--ds-bg)] text-[var(--ds-text)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-accent)]"
            >
              <span className="h-6 w-6 rounded-[4px] bg-[var(--ds-accent-subtle)] text-[var(--ds-accent)] text-[12px] font-semibold flex items-center justify-center shrink-0">
                {initials}
              </span>
              <span className="hidden sm:inline text-[14px] font-medium max-w-[140px] truncate">
                {profile.name}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-[var(--ds-text-secondary)] shrink-0" />
            </button>

            {userMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-52 rounded-[8px] border border-[var(--ds-border)] bg-[var(--ds-surface)] shadow-[var(--ds-shadow-overlay)] py-1 z-50"
              >
                <div className="px-3 py-2 border-b border-[var(--ds-border)]">
                  <p className="text-[14px] font-semibold text-[var(--ds-text)] truncate">
                    {profile.name}
                  </p>
                  <p className="text-[12px] text-[var(--ds-text-secondary)] truncate">
                    {profile.email || profile.role}
                  </p>
                </div>

                <div className="p-1">
                  <Link
                    href="/settings"
                    role="menuitem"
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2.5 w-full px-2.5 py-2 text-[14px] text-[var(--ds-text)] hover:bg-[var(--ds-bg)] rounded-[4px] transition-colors"
                  >
                    <Settings className="h-4 w-4 text-[var(--ds-text-secondary)] shrink-0" />
                    <span>Settings</span>
                  </Link>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="flex items-center gap-2.5 w-full px-2.5 py-2 text-[14px] text-[var(--ds-danger)] hover:bg-[var(--ds-danger-subtle)] rounded-[4px] transition-colors text-left"
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <GlobalSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  )
}
