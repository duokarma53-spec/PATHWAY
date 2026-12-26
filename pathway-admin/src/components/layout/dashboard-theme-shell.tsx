"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

export function DashboardThemeShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isLiquid = pathname !== "/login"

  React.useEffect(() => {
    if (typeof document === "undefined") return
    document.body.classList.toggle("pw-liquid-scope", isLiquid)
    return () => {
      document.body.classList.remove("pw-liquid-scope")
    }
  }, [isLiquid])

  return (
    <div
      className={cn(
        "relative flex h-screen flex-col overflow-hidden",
        isLiquid
          ? "pw-liquid-scope bg-[#140D0A] text-[#F5EEE7]"
          : "bg-[var(--pw-bg)] text-[var(--pw-ink)]"
      )}
    >
      {isLiquid && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden z-0 bg-[radial-gradient(90%_60%_at_18%_6%,rgba(33,19,14,0.88)_0%,#140D0A_70%)]"
        >
          {/* Subtle atmospheric amber & bronze refraction behind smoked-glass panels */}
          <div className="pw-ambient-orb-1 absolute -top-[180px] -left-[140px] h-[560px] w-[560px] rounded-full blur-[88px] opacity-35" />
          <div className="pw-ambient-orb-2 absolute top-[20%] -right-[160px] h-[600px] w-[600px] rounded-full blur-[96px] opacity-30" />
          <div className="pw-ambient-orb-3 absolute -bottom-[200px] left-[22%] h-[520px] w-[640px] rounded-full blur-[96px] opacity-25" />
        </div>
      )}

      <div className="relative z-10 flex h-full flex-col overflow-hidden">{children}</div>
    </div>
  )
}
