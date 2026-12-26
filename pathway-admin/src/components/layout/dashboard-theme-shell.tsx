"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"

export function DashboardThemeShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const isLiquidToday = pathname === "/"

  React.useEffect(() => {
    if (typeof document === "undefined") return
    document.body.classList.toggle("pw-liquid-scope", isLiquidToday)
    return () => {
      document.body.classList.remove("pw-liquid-scope")
    }
  }, [isLiquidToday])

  return (
    <div
      className={cn(
        "relative flex h-screen flex-col overflow-hidden",
        isLiquidToday
          ? "pw-liquid-scope bg-[#140D0A] text-[#FBF3EA]"
          : "bg-[var(--pw-bg)] text-[var(--pw-ink)]"
      )}
    >
      {isLiquidToday && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden z-0 bg-[radial-gradient(90%_60%_at_22%_8%,rgba(30,19,13,0.92)_0%,#140D0A_68%)]"
        >
          {/* Large fluid amber & copper shapes refracting behind liquid cards */}
          <div className="pw-ambient-orb-1 absolute -top-[160px] -left-[120px] h-[600px] w-[600px] rounded-full blur-[78px] opacity-80" />
          <div className="pw-ambient-orb-2 absolute top-[18%] -right-[140px] h-[640px] w-[640px] rounded-full blur-[88px] opacity-75" />
          <div className="pw-ambient-orb-3 absolute -bottom-[190px] left-[20%] h-[560px] w-[680px] rounded-full blur-[92px] opacity-70" />
        </div>
      )}

      <div className="relative z-10 flex h-full flex-col overflow-hidden">{children}</div>
    </div>
  )
}
