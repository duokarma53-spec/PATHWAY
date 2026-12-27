"use client"

import * as React from "react"
import { Check, Copy, Loader2, PenLine } from "lucide-react"
import { cn } from "@/lib/utils"

interface AiMessageHelperCardProps {
  studentName: string
  destination: string
  course: string
  intake: string
  onInsertDraft: (draft: string) => void
}

const GOALS = [
  "First greeting",
  "Follow-up",
  "Document reminder",
  "Offer letter check-in",
  "Visa / fee reminder",
]

const TONES = ["Warm & Professional", "Short WhatsApp", "Formal Email", "Hinglish"]
const LENGTHS = ["Short", "Medium", "Detailed"]

export function AiMessageHelperCard({
  studentName,
  destination,
  course,
  intake,
  onInsertDraft,
}: AiMessageHelperCardProps) {
  const [goal, setGoal] = React.useState(GOALS[0])
  const [tone, setTone] = React.useState(TONES[0])
  const [length, setLength] = React.useState(LENGTHS[0])
  const [customPrompt, setCustomPrompt] = React.useState("")
  const [draft, setDraft] = React.useState("")
  const [engineMode, setEngineMode] = React.useState<"ai" | "instant" | null>(null)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [copied, setCopied] = React.useState(false)

  const handleGenerate = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch("/api/ai/message-helper", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentName,
          destination,
          course,
          intake,
          tone,
          length,
          intent: goal,
          customPrompt,
        }),
      })
      const data = (await res.json()) as {
        draft?: string
        mode?: "ai" | "instant"
        error?: string
      }
      if (!res.ok || !data.draft) {
        setError(data.error || "Could not draft a message right now.")
        return
      }
      setDraft(data.draft)
      setEngineMode(data.mode || "instant")
    } catch {
      setError("Network error while drafting message.")
    } finally {
      setLoading(false)
    }
  }

  const handleCopy = async () => {
    if (!draft) return
    try {
      await navigator.clipboard.writeText(draft)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Ignore clipboard failure
    }
  }

  return (
    <div className="glass-panel rounded-[22px] p-4 sm:p-5 border border-white/65 shadow-[0_14px_34px_-16px_rgba(45,37,28,0.22),inset_0_1px_0_rgba(255,255,255,0.82)] space-y-3.5">
      <div className="relative z-[3] space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              aria-hidden="true"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px] bg-[#E99445] text-white border border-white/40 shadow-[0_6px_14px_-6px_rgba(233,148,69,0.55)]"
            >
              <PenLine className="h-4 w-4" strokeWidth={1.9} />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-[14px] font-bold text-[#33312E]">Message Helper</h3>
                <span className="rounded-full bg-[#33312E]/8 border border-[#8F8270]/25 px-2 py-0.5 text-[10px] font-semibold text-[#585651]">
                  Powered by DuoKarma AI
                </span>
              </div>
              <p className="text-[11.5px] text-[#77736C]">
                Draft a tailored reply for {studentName.split(/\s+/)[0] || "this student"}
              </p>
            </div>
          </div>

          {engineMode && !loading && (
            <span className="text-[10.5px] font-medium text-[#77736C]">
              {engineMode === "ai" ? "Live AI draft" : "Instant template"}
            </span>
          )}
        </div>

        {/* Quick goal chips */}
        <div className="flex flex-wrap gap-1.5">
          {GOALS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGoal(g)}
              className={cn(
                "rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer",
                goal === g
                  ? "bg-[#33312E] text-white shadow-sm"
                  : "bg-white/60 text-[#4D4A44] border border-[#8F8270]/25 hover:bg-white/85"
              )}
            >
              {g}
            </button>
          ))}
        </div>

        {/* Tone / Length / Custom note */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <select
            aria-label="Message tone"
            value={tone}
            onChange={(e) => setTone(e.target.value)}
            className="h-10 sm:h-9 rounded-[12px] border border-[#8F8270]/28 bg-white/75 px-3 text-[16px] sm:text-[12.5px] text-[#33312E] focus:outline-none focus:ring-2 focus:ring-[#E99445]"
          >
            {TONES.map((t) => (
              <option key={t} value={t}>
                Tone: {t}
              </option>
            ))}
          </select>

          <select
            aria-label="Message length"
            value={length}
            onChange={(e) => setLength(e.target.value)}
            className="h-10 sm:h-9 rounded-[12px] border border-[#8F8270]/28 bg-white/75 px-3 text-[16px] sm:text-[12.5px] text-[#33312E] focus:outline-none focus:ring-2 focus:ring-[#E99445]"
          >
            {LENGTHS.map((l) => (
              <option key={l} value={l}>
                Length: {l}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={customPrompt}
            maxLength={350}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder="Optional note (e.g. ask if Saturday 4 PM works for parents)..."
            className="flex-1 min-w-0 h-10 sm:h-9 rounded-[12px] border border-[#8F8270]/28 bg-white/75 px-3 text-[16px] sm:text-[12.5px] text-[#33312E] placeholder:text-[#8F8270] focus:outline-none focus:ring-2 focus:ring-[#E99445]"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGenerate()}
            className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#E99445] hover:bg-[#DF8633] px-4 h-10 sm:h-9 text-[13px] sm:text-[12.5px] font-semibold text-white shadow-[0_6px_14px_-4px_rgba(233,148,69,0.5)] cursor-pointer disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Drafting…
              </>
            ) : (
              "Draft Message"
            )}
          </button>
        </div>

        {error && (
          <p role="alert" className="text-[12px] text-[#9E2955]">
            {error}
          </p>
        )}

        {draft && (
          <div className="rounded-[14px] border border-[#8F8270]/22 bg-gradient-to-br from-[#FFFBF4]/92 to-[#EFE6D8]/78 p-3.5 space-y-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
            <p className="text-[13px] text-[#33312E] leading-relaxed whitespace-pre-line break-words">
              {draft}
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1 rounded-full border border-[#8F8270]/28 bg-white/75 px-3 py-1 text-[11.5px] font-semibold text-[#33312E] hover:bg-white cursor-pointer"
              >
                {copied ? <Check className="h-3 w-3 text-[#256D24]" /> : <Copy className="h-3 w-3" />}
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                onClick={() => onInsertDraft(draft)}
                className="inline-flex items-center gap-1 rounded-full bg-[#33312E] px-3.5 py-1 text-[11.5px] font-semibold text-white hover:bg-[#4A4640] cursor-pointer"
              >
                Insert into Message
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
