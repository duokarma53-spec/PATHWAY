"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { ArchitecturalBackdrop } from "./architectural-backdrop"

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
        "relative flex h-dvh flex-col overflow-hidden",
        isLiquid
          ? "pw-liquid-scope bg-[#E8E0D5] text-[#33312E]"
          : "bg-[var(--pw-bg)] text-[var(--pw-ink)]"
      )}
    >
      {isLiquid && <ArchitecturalBackdrop />}

      <div className="relative z-10 flex h-full flex-col overflow-hidden">{children}</div>
    </div>
  )
}
