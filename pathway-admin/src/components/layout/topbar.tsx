"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Search, Menu, Settings, LogOut, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { useSidebar } from "@/contexts/sidebar-context"
import { GlobalSearchDialog } from "./global-search-dialog"
import { NotificationDropdown } from "./notification-dropdown"
import { CRMQuickActions } from "../actions/crm-quick-actions"
import { BrandLogo } from "../ui/brand-logo"
import { PwButton } from "@/components/design-system"
import { useAdminProfile } from "@/lib/profile/use-admin-profile"
import { createClient } from "@/lib/supabase/client"
import { SESSION_START_KEY, TOP_NAV_ITEMS } from "./sidebar"

export function Topbar() {
  const pathname = usePathname()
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

  const isNavActive = (href: string) =>
    pathname === href || (href !== "/" && pathname.startsWith(`${href}/`))

  return (
    <>
      <header className="w-full shrink-0 z-20 px-4 pt-3 pb-1 select-none">
        <div className="flex h-[56px] items-center justify-between gap-3 rounded-[9999px] bg-[var(--pw-surface)] border border-[var(--pw-border)] shadow-[var(--pw-shadow-card)] px-3 md:px-4">
          {/* Left: Hamburger (<1024px) + Logo */}
          <div className="flex items-center gap-2.5 shrink-0">
            <PwButton
              type="button"
              variant="secondary"
              size="icon"
              className="lg:hidden h-9 w-9 shrink-0"
              onClick={() => setIsOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </PwButton>

            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-[9999px] pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pw-orange)]"
            >
              <BrandLogo size="xs" />
              <span className="text-[14px] font-bold text-[var(--pw-ink)] whitespace-nowrap hidden sm:inline lg:hidden xl:inline">
                Pathway CRM
              </span>
            </Link>
          </div>

          {/* Center: Pill Menu (>= 1024px) */}
          <nav
            aria-label="Primary workspace navigation"
            className="hidden lg:flex items-center gap-1 rounded-[9999px] bg-[var(--pw-surface-subtle)] border border-[var(--pw-border)] p-1 shrink-0"
          >
            {TOP_NAV_ITEMS.map((item) => {
              const active = isNavActive(item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "rounded-[9999px] px-3 xl:px-3.5 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pw-orange)]",
                    active
                      ? "bg-[var(--pw-ink)] text-white font-semibold"
                      : "text-[var(--pw-ink-secondary)] hover:text-[var(--pw-ink)] hover:bg-[var(--pw-surface)]"
                  )}
                >
                  {item.name}
                </Link>
              )
            })}
          </nav>

          {/* Right: Search (Ctrl+K), New, Notifications, Profile */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden md:flex h-9 items-center gap-2 rounded-[9999px] border border-[var(--pw-border)] bg-[var(--pw-surface-subtle)] hover:bg-[var(--pw-surface)] px-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pw-orange)]"
              aria-label="Search (Ctrl+K)"
            >
              <Search className="h-4 w-4 text-[var(--pw-ink-secondary)] shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline text-[13px] text-[var(--pw-ink-secondary)]">
                Search...
              </span>
              <kbd className="inline-flex h-5 items-center rounded-[9999px] border border-[var(--pw-border)] bg-[var(--pw-surface)] px-1.5 text-[11px] font-medium text-[var(--pw-ink-secondary)] tabular-nums shrink-0">
                Ctrl K
              </kbd>
            </button>

            <PwButton
              type="button"
              variant="secondary"
              size="icon"
              className="md:hidden h-9 w-9 shrink-0"
              onClick={() => setSearchOpen(true)}
              aria-label="Search"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </PwButton>

            <CRMQuickActions />

            <NotificationDropdown />

            {/* Profile Dropdown */}
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((prev) => !prev)}
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
                aria-label="Profile menu"
                className="flex items-center gap-2 h-9 pl-1.5 pr-2.5 rounded-[9999px] border border-[var(--pw-border)] bg-[var(--pw-surface)] hover:bg-[var(--pw-surface-subtle)] text-[var(--pw-ink)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--pw-orange)]"
              >
                <span className="h-6 w-6 rounded-[9999px] bg-[var(--pw-ink)] text-white text-[11px] font-semibold flex items-center justify-center shrink-0">
                  {initials}
                </span>
                <span className="hidden xl:inline text-[13px] font-medium max-w-[120px] truncate">
                  {profile.name}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[var(--pw-ink-secondary)] shrink-0" aria-hidden="true" />
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 rounded-[var(--pw-radius-card)] border border-[var(--pw-border)] bg-[var(--pw-surface)] shadow-[var(--pw-shadow-overlay)] py-1.5 z-50"
                >
                  <div className="px-4 py-2.5 border-b border-[var(--pw-border)]">
                    <p className="text-[13px] font-semibold text-[var(--pw-ink)] truncate">
                      {profile.name}
                    </p>
                    <p className="text-[12px] text-[var(--pw-ink-secondary)] truncate">
                      {profile.email || profile.role}
                    </p>
                  </div>

                  <div className="p-1.5 space-y-0.5">
                    <Link
                      href="/settings"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 w-full px-3 py-2 text-[13px] font-medium text-[var(--pw-ink)] hover:bg-[var(--pw-surface-subtle)] rounded-[12px] transition-colors"
                    >
                      <Settings className="h-4 w-4 text-[var(--pw-ink-secondary)] shrink-0" aria-hidden="true" />
                      <span>Settings</span>
                    </Link>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="flex items-center gap-2.5 w-full px-3 py-2 text-[13px] font-medium text-[var(--pw-danger)] hover:bg-[var(--pw-danger-soft)] rounded-[12px] transition-colors text-left cursor-pointer"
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

      <GlobalSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </>
  )
}
