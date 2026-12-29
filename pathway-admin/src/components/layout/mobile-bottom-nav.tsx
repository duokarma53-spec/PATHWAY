"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  CreditCard,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Users,
} from "lucide-react"
import { useSidebar } from "@/contexts/sidebar-context"
import { cn } from "@/lib/utils"

interface MobileNavItem {
  label: string
  href: string
  icon: React.ElementType
}

export function MobileBottomNav() {
  const pathname = usePathname()
  const { isOpen, setIsOpen } = useSidebar()

  const navItems: MobileNavItem[] = [
    { label: "Home", href: "/", icon: LayoutDashboard },
    { label: "Leads", href: "/leads", icon: Users },
    { label: "Students", href: "/students", icon: GraduationCap },
    { label: "Payments", href: "/payments", icon: CreditCard },
  ]

  return (
    <nav
      aria-label="Mobile Navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 px-2.5 pt-1 pointer-events-none"
      style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom, 0px))" }}
    >
      <div className="pointer-events-auto mx-auto max-w-[460px] glass-capsule rounded-full px-1.5 py-1 flex items-center justify-between gap-0.5 border border-white/60 shadow-[0_14px_34px_-12px_rgba(38,30,22,0.42),inset_0_1px_0_rgba(255,255,255,0.68)]">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/" && pathname.startsWith(`${item.href}/`))
          const Icon = item.icon

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex-1 min-w-0 flex flex-col items-center justify-center min-h-[46px] px-1 py-1 rounded-full transition-all touch-manipulation select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]",
                isActive
                  ? "bg-[#E99445] text-white font-semibold shadow-[0_6px_14px_-4px_rgba(233,148,69,0.55)]"
                  : "text-[#4D4A44] active:bg-white/50 hover:text-[#2B2925] font-medium"
              )}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={isActive ? 2.1 : 1.75} aria-hidden="true" />
              <span className="text-[10.5px] leading-tight mt-0.5 truncate max-w-full">
                {item.label}
              </span>
            </Link>
          )
        })}

        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-label="Open full navigation menu"
          className={cn(
            "flex-1 min-w-0 flex flex-col items-center justify-center min-h-[46px] px-1 py-1 rounded-full transition-all touch-manipulation select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445]",
            isOpen
              ? "bg-[#3A3530] text-white font-semibold shadow-sm"
              : "text-[#4D4A44] active:bg-white/50 hover:text-[#2B2925] font-medium"
          )}
        >
          <Menu className="h-[18px] w-[18px] shrink-0" strokeWidth={1.85} aria-hidden="true" />
          <span className="text-[10.5px] leading-tight mt-0.5 truncate max-w-full">
            More
          </span>
        </button>
      </div>
    </nav>
  )
}
