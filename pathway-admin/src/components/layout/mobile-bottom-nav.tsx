"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { LayoutDashboard, Users, GraduationCap, CheckSquare, Menu } from "lucide-react"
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
    { label: "Today", href: "/", icon: LayoutDashboard },
    { label: "Leads", href: "/leads", icon: Users },
    { label: "Students", href: "/students", icon: GraduationCap },
    { label: "Tasks", href: "/tasks", icon: CheckSquare },
  ]

  return (
    <nav
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--ds-surface)] border-t border-[var(--ds-border)]"
      style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
    >
      <div className="flex items-center justify-around px-2 py-1.5">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/" && pathname.startsWith(item.href))
          const Icon = item.icon

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex flex-col items-center justify-center py-1 px-3 rounded-[4px] transition-colors min-w-[56px]",
                isActive
                  ? "text-[var(--ds-accent)] font-semibold"
                  : "text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]"
              )}
            >
              <Icon className="h-5 w-5" />
              <span className="text-[12px] mt-0.5">{item.label}</span>
            </Link>
          )
        })}

        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className={cn(
            "relative flex flex-col items-center justify-center py-1 px-3 rounded-[4px] transition-colors min-w-[56px]",
            isOpen
              ? "text-[var(--ds-accent)] font-semibold"
              : "text-[var(--ds-text-secondary)] hover:text-[var(--ds-text)]"
          )}
          aria-label="Open Full Navigation Menu"
        >
          <Menu className="h-5 w-5" />
          <span className="text-[12px] mt-0.5">More</span>
        </button>
      </div>
    </nav>
  )
}
