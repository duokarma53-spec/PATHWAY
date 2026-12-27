"use client"

import * as React from "react"
import { ChevronDown, ChevronUp, Loader2, Send, SlidersHorizontal } from "lucide-react"
import { cn } from "@/lib/utils"

type AdvisorMode = "summary" | "detailed" | "suggestions" | "ask"

const MODE_OPTIONS: { id: AdvisorMode; label: string }[] = [
  { id: "summary", label: "Summary" },
  { id: "detailed", label: "Detailed Analysis" },
  { id: "suggestions", label: "Future Suggestions" },
]

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#1F1D1A]">
          {part.slice(2, -2).replace(/\*/g, "")}
        </strong>
      )
    }
    return <React.Fragment key={idx}>{part.replace(/\*/g, "")}</React.Fragment>
  })
}

function renderAdvisorOutput(raw: string): React.ReactNode {
  const lines = raw.split(/\r?\n/)
  const blocks: React.ReactNode[] = []

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim()
    if (!trimmed) {
      blocks.push(<div key={`sp-${i}`} className="h-2.5" aria-hidden="true" />)
      continue
    }

    // Standalone bold heading or markdown heading (e.g. **Summary** or ### Summary)
    const mdHeading = trimmed.match(/^#{1,4}\s+(.*)$/)
    const boldHeading = trimmed.match(/^\*\*([^*]+)\*\*:?$/)
    if (mdHeading || boldHeading) {
      const title = (mdHeading?.[1] || boldHeading?.[1] || "").replace(/\*/g, "").trim()
      blocks.push(
        <h4
          key={`hd-${i}`}
          className="text-[12.5px] font-bold uppercase tracking-[0.06em] text-[#9A4E10] pt-3 pb-1 first:pt-0 border-b border-[#8F8270]/18 mb-2"
        >
          {title}
        </h4>
      )
      continue
    }

    // Numbered item (e.g. 1. Contact leads)
    const numMatch = trimmed.match(/^(\d+)[.)]\s+(.*)$/)
    if (numMatch) {
      blocks.push(
        <div
          key={`nm-${i}`}
          className="flex items-start gap-2.5 pt-2.5 first:pt-0"
        >
          <span className="mt-[2px] flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#E99445]/18 border border-[#E99445]/35 text-[11px] font-bold text-[#9A4E10]">
            {numMatch[1]}
          </span>
          <p className="flex-1 min-w-0 text-[13.5px] font-semibold leading-[1.6] text-[#24211D] break-words">
            {renderInlineBold(numMatch[2])}
          </p>
        </div>
      )
      continue
    }

    // Bullet item (e.g. * **Action:** ... or - ... or • ...)
    const bulletMatch = trimmed.match(/^(?:[*•\-–]+)\s+(.*)$/)
    if (bulletMatch) {
      const cleanBody = bulletMatch[1].replace(/^(?:[*•\-–]+)\s+/, "")
      blocks.push(
        <div key={`bl-${i}`} className="flex items-start gap-2.5 pl-1.5">
          <span
            aria-hidden="true"
            className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#D98232]"
          />
          <p className="flex-1 min-w-0 text-[13.5px] leading-[1.68] text-[#35322D] break-words">
            {renderInlineBold(cleanBody)}
          </p>
        </div>
      )
      continue
    }

    // Regular paragraph
    blocks.push(
      <p
        key={`p-${i}`}
        className="text-[13.5px] leading-[1.7] text-[#35322D] break-words"
      >
        {renderInlineBold(trimmed)}
      </p>
    )
  }

  return <div className="space-y-1.5">{blocks}</div>
}

export function DashboardAiAdvisor() {
  const [expanded, setExpanded] = React.useState(false)
  const [activeMode, setActiveMode] = React.useState<AdvisorMode>("summary")
  const [loading, setLoading] = React.useState(false)
  const [output, setOutput] = React.useState<string>("")
  const [engineMode, setEngineMode] = React.useState<"ai" | "instant" | null>(null)
  const [question, setQuestion] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)

  const runAdvisor = React.useCallback(
    async (mode: AdvisorMode, customQuestion?: string) => {
      setActiveMode(mode)
      setExpanded(true)
      setLoading(true)
      setError(null)
      try {
        const res = await fetch("/api/ai/dashboard-advisor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode, question: customQuestion || "" }),
        })
        const data = (await res.json()) as {
          text?: string
          mode?: "ai" | "instant"
          error?: string
        }
        if (!res.ok || !data.text) {
          setError(data.error || "Unable to generate insight right now.")
          return
        }
        setOutput(data.text)
        setEngineMode(data.mode || "instant")
      } catch {
        setError("Could not reach the server. Please try again.")
      } finally {
        setLoading(false)
      }
    },
    []
  )

  const handleToggle = () => {
    const next = !expanded
    setExpanded(next)
    if (next && !output && !loading) {
      void runAdvisor("summary")
    }
  }

  return (
    <section
      aria-label="DuoKarma AI Dashboard Advisor"
      className="glass-panel rounded-[22px] p-4 sm:p-5 border border-white/65 shadow-[0_18px_42px_-18px_rgba(45,37,28,0.22),inset_0_1px_0_rgba(255,255,255,0.8)]"
    >
      <div className="relative z-[3] space-y-4">
        {/* Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <button
            type="button"
            onClick={handleToggle}
            className="flex items-start sm:items-center gap-3 text-left min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E99445] rounded-[12px]"
          >
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[#E99445] text-white border border-white/45 shadow-[0_8px_18px_-6px_rgba(233,148,69,0.6),inset_0_1px_0_rgba(255,255,255,0.45)]"
            >
              <SlidersHorizontal className="h-[18px] w-[18px]" strokeWidth={1.9} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-display text-[15.5px] font-bold text-[#33312E]">
                  CRM Advisor
                </span>
                <span className="rounded-full bg-[#33312E]/8 border border-[#8F8270]/25 px-2 py-0.5 text-[10.5px] font-semibold text-[#585651] whitespace-nowrap">
                  Powered by DuoKarma AI
                </span>
              </span>
              <span className="block text-[12px] leading-snug text-[#77736C] mt-0.5">
                Quick summaries, clear points, and next-step suggestions
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={handleToggle}
            className="glass-pill w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 sm:py-1.5 text-[12px] font-semibold text-[#33312E] hover:bg-white/75 transition-colors cursor-pointer shrink-0"
          >
            <span>{expanded ? "Hide" : "Open Advisor"}</span>
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>

        {expanded && (
          <div className="space-y-3.5 pt-2.5 border-t border-[#8F8270]/18">
            {/* Mode Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5">
                {MODE_OPTIONS.map((opt) => {
                  const active = activeMode === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={loading}
                      onClick={() => void runAdvisor(opt.id)}
                      className={cn(
                        "rounded-full px-2.5 sm:px-3.5 py-2 sm:py-1.5 text-[11.5px] sm:text-[12px] font-semibold leading-tight text-center transition-all cursor-pointer",
                        active
                          ? "bg-[#E99445] text-white shadow-[0_6px_14px_-4px_rgba(233,148,69,0.5)] border border-white/40"
                          : "bg-white/60 text-[#4D4A44] border border-[#8F8270]/25 hover:bg-white/85"
                      )}
                    >
                      {opt.id === "detailed" ? (
                        <>
                          <span className="sm:hidden">Details</span>
                          <span className="hidden sm:inline">{opt.label}</span>
                        </>
                      ) : opt.id === "suggestions" ? (
                        <>
                          <span className="sm:hidden">Ideas</span>
                          <span className="hidden sm:inline">{opt.label}</span>
                        </>
                      ) : (
                        opt.label
                      )}
                    </button>
                  )
                })}
              </div>

              {engineMode && !loading && (
                <span className="text-[11px] font-medium text-[#77736C] sm:text-right">
                  {engineMode === "ai" ? "Live AI analysis" : "Instant data analysis"}
                </span>
              )}
            </div>

            {/* Liquid Result Surface */}
            <div className="rounded-[18px] border border-[#8F8270]/22 bg-gradient-to-br from-[#FFFBF4]/92 to-[#F2E9DB]/80 p-4 sm:p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_6px_18px_-10px_rgba(45,37,28,0.16)] min-h-[88px] max-h-[520px] overflow-y-auto overflow-x-hidden">
              {loading ? (
                <div className="flex items-center gap-2.5 text-[13.5px] text-[#6B665F] py-3">
                  <Loader2 className="h-4 w-4 animate-spin text-[#B45D14] shrink-0" />
                  <span>Analyzing your live CRM data…</span>
                </div>
              ) : error ? (
                <p role="alert" className="text-[13.5px] text-[#9E2955] break-words">
                  {error}
                </p>
              ) : (
                renderAdvisorOutput(output)
              )}
            </div>

            {/* Follow-up Question Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                const q = question.trim()
                if (q.length < 2 || loading) return
                void runAdvisor("ask", q)
                setQuestion("")
              }}
              className="flex items-center gap-2 rounded-full border border-[#8F8270]/28 bg-white/75 pl-4 pr-1.5 py-1 shadow-[inset_0_1px_3px_rgba(45,37,28,0.06)]"
            >
              <input
                type="text"
                value={question}
                maxLength={400}
                disabled={loading}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask anything — stats, visas, tips..."
                aria-label="Ask DuoKarma AI"
                className="flex-1 min-w-0 bg-transparent text-[16px] sm:text-[13px] text-[#33312E] placeholder:text-[#8F8270] focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading || question.trim().length < 2}
                aria-label="Ask advisor"
                className="h-9 w-9 sm:h-8 sm:w-8 rounded-full bg-[#33312E] text-white hover:bg-[#E99445] flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>

            <p className="text-[11px] text-[#77736C]">
              Ask anything freely — CRM stats use live summary counts only, never student passports or local documents.
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
