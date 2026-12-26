"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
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
import { SESSION_START_KEY, TOP_NAV_ITEMS } from "./sidebar"

const GlobalSearchDialog = dynamic(
  () => import("./global-search-dialog").then((m) => m.GlobalSearchDialog),
  { ssr: false }
)

export function Topbar() {
  const pathname = usePathname()
  const isLiquid = pathname === "/"
  const { setIsOpen } = useSidebar()
  const [searchOpen, setSearchOpen] = React.useState(false)
  const [userMenuOpen, setUserMenuOpen] = React.useState(false)
  const userMenuRef = React.useRef<HTMLDivElement>(null)
  const navRef = React.useRef<HTMLElement>(null)
  const navItemRefs = React.useRef<Record<string, HTMLAnchorElement | null>>({})
  const [pillRect, setPillRect] = React.useState<{ left: number; width: number } | null>(null)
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

  const isNavActive = React.useCallback(
    (href: string) => pathname === href || (href !== "/" && pathname.startsWith(`${href}/`)),
    [pathname]
  )

  const activeNavHref = React.useMemo(
    () => TOP_NAV_ITEMS.find((item) => isNavActive(item.href))?.href ?? null,
    [isNavActive]
  )

  const measureActivePill = React.useCallback(() => {
    if (!activeNavHref) {
      setPillRect(null)
      return
    }
    const el = navItemRefs.current[activeNavHref]
    if (!el) return
    setPillRect({
      left: el.offsetLeft,
      width: el.offsetWidth,
    })
  }, [activeNavHref])

  React.useLayoutEffect(() => {
    measureActivePill()
  }, [measureActivePill])

  React.useEffect(() => {
    const navEl = navRef.current
    if (!navEl || typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(() => measureActivePill())
    ro.observe(navEl)
    return () => ro.disconnect()
  }, [measureActivePill])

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
      <header className="w-full shrink-0 z-20 px-4 pt-3 pb-1 select-none">
        <div
          className={cn(
            "flex h-[58px] items-center justify-between gap-3 rounded-[9999px] px-3 md:px-4",
            isLiquid
              ? "pw-liquid-shell-pill"
              : "bg-[var(--pw-surface)] border border-[var(--pw-border)] shadow-[var(--pw-shadow-card)]"
          )}
        >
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
              className={cn(
                "flex items-center gap-2.5 rounded-[9999px] pr-1 focus-visible:outline-none focus-visible:ring-2",
                isLiquid ? "focus-visible:ring-[#F4A261]" : "focus-visible:ring-[var(--pw-orange)]"
              )}
            >
              <BrandLogo size="xs" />
              <span
                className={cn(
                  "text-[14px] font-bold whitespace-nowrap hidden sm:inline lg:hidden xl:inline",
                  isLiquid ? "text-[#FBF3EA]" : "text-[var(--pw-ink)]"
                )}
              >
                Pathway CRM
              </span>
            </Link>
          </div>

          {/* Center: Pill Menu (>= 1024px) with fluid sliding active pill */}
          <nav
            ref={navRef}
            aria-label="Primary workspace navigation"
            className={cn(
              "relative hidden lg:flex items-center gap-1 rounded-[9999px] p-1 shrink-0",
              isLiquid
                ? "border border-[rgba(246,215,176,0.16)] bg-[rgba(20,13,10,0.58)]"
                : "bg-[var(--pw-surface-subtle)] border border-[var(--pw-border)]"
            )}
          >
            {isLiquid && pillRect && (
              <span
                aria-hidden="true"
                style={{
                  width: pillRect.width,
                  transform: `translate3d(${pillRect.left - 4}px, 0, 0)`,
                }}
                className="pw-liquid-sliding-indicator pointer-events-none absolute top-1 left-1 bottom-1 rounded-[9999px] bg-[linear-gradient(135deg,#F4A261_0%,#E8742C_100%)] shadow-[inset_0_1px_0_rgba(251,243,234,0.65),0_4px_14px_-4px_rgba(20,13,10,0.6)]"
              />
            )}

            {TOP_NAV_ITEMS.map((item) => {
              const active = isNavActive(item.href)
              return (
                <Link
                  key={item.href}
                  ref={(node) => {
                    navItemRefs.current[item.href] = node
                  }}
                  href={item.href}
                  prefetch={true}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative z-[1] rounded-[9999px] px-3 xl:px-3.5 py-1.5 text-[13px] whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2",
                    isLiquid
                      ? cn(
                          "focus-visible:ring-[#F4A261]",
                          active
                            ? "text-[#140D0A] font-semibold"
                            : "text-[#C9B5A6] hover:text-[#FBF3EA] font-medium"
                        )
                      : cn(
                          "focus-visible:ring-[var(--pw-orange)] font-medium",
                          active
                            ? "bg-[var(--pw-ink)] text-white font-semibold"
                            : "text-[var(--pw-ink-secondary)] hover:text-[var(--pw-ink)] hover:bg-[var(--pw-surface)]"
                        )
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
              className={cn(
                "hidden md:flex h-9 items-center gap-2 rounded-[9999px] px-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2",
                isLiquid
                  ? "border border-[rgba(246,215,176,0.18)] bg-[rgba(20,13,10,0.65)] hover:bg-[rgba(30,19,13,0.92)] focus-visible:ring-[#F4A261]"
                  : "border border-[var(--pw-border)] bg-[var(--pw-surface-subtle)] hover:bg-[var(--pw-surface)] focus-visible:ring-[var(--pw-orange)]"
              )}
              aria-label="Search (Ctrl+K)"
            >
              <Search
                className={cn("h-4 w-4 shrink-0", isLiquid ? "text-[#C9B5A6]" : "text-[var(--pw-ink-secondary)]")}
                aria-hidden="true"
              />
              <span
                className={cn(
                  "hidden xl:inline text-[13px]",
                  isLiquid ? "text-[#C9B5A6]" : "text-[var(--pw-ink-secondary)]"
                )}
              >
                Search...
              </span>
              <kbd
                className={cn(
                  "inline-flex h-5 items-center rounded-[9999px] px-1.5 text-[11px] font-medium tabular-nums shrink-0",
                  isLiquid
                    ? "border border-[rgba(246,215,176,0.16)] bg-[rgba(30,19,13,0.9)] text-[#F6D7B0]"
                    : "border border-[var(--pw-border)] bg-[var(--pw-surface)] text-[var(--pw-ink-secondary)]"
                )}
              >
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
                className={cn(
                  "flex items-center gap-2 h-9 pl-1.5 pr-2.5 rounded-[9999px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2",
                  isLiquid
                    ? "border border-[rgba(246,215,176,0.2)] bg-[rgba(20,13,10,0.72)] hover:bg-[rgba(30,19,13,0.94)] text-[#FBF3EA] focus-visible:ring-[#F4A261]"
                    : "border border-[var(--pw-border)] bg-[var(--pw-surface)] hover:bg-[var(--pw-surface-subtle)] text-[var(--pw-ink)] focus-visible:ring-[var(--pw-orange)]"
                )}
              >
                <span
                  className={cn(
                    "h-6 w-6 rounded-[9999px] text-[11px] font-bold flex items-center justify-center shrink-0",
                    isLiquid
                      ? "bg-[#E8742C] text-[#140D0A]"
                      : "bg-[var(--pw-ink)] text-white"
                  )}
                >
                  {initials}
                </span>
                <span className="hidden xl:inline text-[13px] font-medium max-w-[120px] truncate">
                  {profile.name}
                </span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 shrink-0",
                    isLiquid ? "text-[#C9B5A6]" : "text-[var(--pw-ink-secondary)]"
                  )}
                  aria-hidden="true"
                />
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  className={cn(
                    "absolute right-0 mt-2 w-56 shadow-[var(--pw-shadow-overlay)] py-1.5 z-50",
                    isLiquid
                      ? "rounded-[24px] border border-[rgba(246,215,176,0.22)] bg-[#1E130D] text-[#FBF3EA]"
                      : "rounded-[var(--pw-radius-card)] border border-[var(--pw-border)] bg-[var(--pw-surface)]"
                  )}
                >
                  <div
                    className={cn(
                      "px-4 py-2.5 border-b",
                      isLiquid ? "border-[rgba(246,215,176,0.14)]" : "border-[var(--pw-border)]"
                    )}
                  >
                    <p className={cn("text-[13px] font-semibold truncate", isLiquid ? "text-[#FBF3EA]" : "text-[var(--pw-ink)]")}>
                      {profile.name}
                    </p>
                    <p className={cn("text-[12px] truncate", isLiquid ? "text-[#C9B5A6]" : "text-[var(--pw-ink-secondary)]")}>
                      {profile.email || profile.role}
                    </p>
                  </div>

                  <div className="p-1.5 space-y-0.5">
                    <Link
                      href="/settings"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                      className={cn(
                        "flex items-center gap-2.5 w-full px-3 py-2 text-[13px] font-medium rounded-[14px] transition-colors",
                        isLiquid
                          ? "text-[#FBF3EA] hover:bg-[rgba(246,215,176,0.1)]"
                          : "text-[var(--pw-ink)] hover:bg-[var(--pw-surface-subtle)]"
                      )}
                    >
                      <Settings
                        className={cn("h-4 w-4 shrink-0", isLiquid ? "text-[#C9B5A6]" : "text-[var(--pw-ink-secondary)]")}
                        aria-hidden="true"
                      />
                      <span>Settings</span>
                    </Link>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className={cn(
                        "flex items-center gap-2.5 w-full px-3 py-2 text-[13px] font-medium rounded-[14px] transition-colors text-left cursor-pointer",
                        isLiquid
                          ? "text-[#F4A261] hover:bg-[rgba(194,83,28,0.28)]"
                          : "text-[var(--pw-danger)] hover:bg-[var(--pw-danger-soft)]"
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
