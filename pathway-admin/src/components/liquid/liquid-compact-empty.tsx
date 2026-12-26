"use client"

import * as React from "react"
import Link from "next/link"
import { PwButton } from "@/components/design-system"

export type EmptyIllustrationKind = "tasks" | "docs" | "appointments" | "chart" | "apps" | "leads"

export interface LiquidCompactEmptyProps {
  kind: EmptyIllustrationKind
  sentence: string
  actionLabel?: string
  actionHref?: string
  onAction?: () => void
}

function FineLineIllustration({ kind }: { kind: EmptyIllustrationKind }) {
  const strokeMain = "#F6D7B0"
  const strokeAccent = "#F4A261"

  if (kind === "tasks") {
    return (
      <svg width="44" height="36" viewBox="0 0 44 36" fill="none" aria-hidden="true">
        <rect x="6" y="5" width="32" height="26" rx="7" stroke={strokeMain} strokeOpacity="0.45" strokeWidth="1.25" />
        <path d="M15.5 18.2L20 22.4L29 13.6" stroke={strokeAccent} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }

  if (kind === "docs") {
    return (
      <svg width="44" height="36" viewBox="0 0 44 36" fill="none" aria-hidden="true">
        <path d="M13 6H25L31 12V30H13V6Z" stroke={strokeMain} strokeOpacity="0.45" strokeWidth="1.25" strokeLinejoin="round" />
        <path d="M25 6V12H31" stroke={strokeAccent} strokeWidth="1.25" strokeLinejoin="round" />
        <path d="M17.5 18H26.5M17.5 23H24" stroke={strokeAccent} strokeWidth="1.25" strokeLinecap="round" />
      </svg>
    )
  }

  if (kind === "appointments") {
    return (
      <svg width="44" height="36" viewBox="0 0 44 36" fill="none" aria-hidden="true">
        <rect x="8" y="8" width="28" height="22" rx="6" stroke={strokeMain} strokeOpacity="0.45" strokeWidth="1.25" />
        <path d="M8 14.5H36M16 5V10M28 5V10" stroke={strokeAccent} strokeWidth="1.25" strokeLinecap="round" />
        <circle cx="22" cy="22" r="2.2" fill={strokeAccent} />
      </svg>
    )
  }

  if (kind === "chart") {
    return (
      <svg width="44" height="36" viewBox="0 0 44 36" fill="none" aria-hidden="true">
        <path d="M7 29H37" stroke={strokeMain} strokeOpacity="0.35" strokeWidth="1.25" strokeLinecap="round" />
        <rect x="11" y="20" width="5" height="9" rx="2.5" stroke={strokeMain} strokeOpacity="0.55" strokeWidth="1.2" />
        <rect x="19.5" y="13" width="5" height="16" rx="2.5" stroke={strokeAccent} strokeWidth="1.25" />
        <rect x="28" y="17" width="5" height="12" rx="2.5" stroke={strokeMain} strokeOpacity="0.55" strokeWidth="1.2" />
      </svg>
    )
  }

  if (kind === "apps") {
    return (
      <svg width="44" height="36" viewBox="0 0 44 36" fill="none" aria-hidden="true">
        <path d="M9 12H35M9 18.5H28M9 25H22" stroke={strokeMain} strokeOpacity="0.45" strokeWidth="1.35" strokeLinecap="round" />
        <circle cx="33" cy="24.5" r="3.5" stroke={strokeAccent} strokeWidth="1.3" />
      </svg>
    )
  }

  return (
    <svg width="44" height="36" viewBox="0 0 44 36" fill="none" aria-hidden="true">
      <rect x="8" y="7" width="28" height="22" rx="6" stroke={strokeMain} strokeOpacity="0.45" strokeWidth="1.25" />
      <path d="M8 14L22 21L36 14" stroke={strokeAccent} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function LiquidCompactEmpty({
  kind,
  sentence,
  actionLabel,
  actionHref,
  onAction,
}: LiquidCompactEmptyProps) {
  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 rounded-[20px] border border-[rgba(246,215,176,0.16)] bg-[rgba(14,8,5,0.68)] shadow-[inset_0_2px_10px_rgba(10,5,3,0.82)] px-4 py-3.5">
      <div className="flex items-center gap-3 min-w-0">
        <div className="shrink-0">
          <FineLineIllustration kind={kind} />
        </div>
        <p className="text-[12.5px] leading-snug text-[#C9B5A6] text-left">{sentence}</p>
      </div>
      {actionLabel && (onAction || actionHref) && (
        actionHref ? (
          <PwButton type="button" variant="secondary" size="sm" asChild className="shrink-0">
            <Link href={actionHref}>{actionLabel}</Link>
          </PwButton>
        ) : (
          <PwButton type="button" variant="secondary" size="sm" onClick={onAction} className="shrink-0">
            {actionLabel}
          </PwButton>
        )
      )}
    </div>
  )
}
