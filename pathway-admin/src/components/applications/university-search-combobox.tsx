"use client"

import * as React from "react"
import { Globe, Loader2, Plus, Search, X } from "lucide-react"
import { cn } from "@/lib/utils"

interface UniversitySuggestion {
  id?: string
  name: string
  country: string
  city: string
  website?: string
  source: "saved" | "global"
}

export interface SelectedUniversity {
  id: string
  name: string
  country: string
}

interface UniversitySearchComboboxProps {
  id?: string
  label?: string
  valueId: string
  valueLabel?: string
  error?: string
  placeholder?: string
  onSelect: (uni: SelectedUniversity | null) => void
}

export function UniversitySearchCombobox({
  id,
  label = "University *",
  valueId,
  valueLabel = "",
  error,
  placeholder = "Type university name (e.g. Oxford, Toronto, Monash)...",
  onSelect,
}: UniversitySearchComboboxProps) {
  const [query, setQuery] = React.useState(valueLabel)
  const [open, setOpen] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [results, setResults] = React.useState<UniversitySuggestion[]>([])
  const [addingCustom, setAddingCustom] = React.useState(false)
  const [customCountry, setCustomCountry] = React.useState("")
  const [localError, setLocalError] = React.useState<string | null>(null)
  const wrapRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    setQuery(valueLabel)
  }, [valueLabel])

  React.useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
        setAddingCustom(false)
      }
    }
    document.addEventListener("mousedown", handleOutside)
    return () => document.removeEventListener("mousedown", handleOutside)
  }, [])

  React.useEffect(() => {
    const trimmed = query.trim()
    if (!open || valueId || trimmed.length < 2) {
      if (trimmed.length < 2) setResults([])
      return
    }

    let cancelled = false
    const timer = setTimeout(async () => {
      setLoading(true)
      setLocalError(null)
      try {
        const res = await fetch(`/api/universities/search?q=${encodeURIComponent(trimmed)}`)
        if (!res.ok) return
        const data = (await res.json()) as { results?: UniversitySuggestion[] }
        if (!cancelled) {
          setResults(Array.isArray(data.results) ? data.results : [])
        }
      } catch {
        if (!cancelled) setResults([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, 250)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [open, query, valueId])

  const commitUniversity = async (item: {
    id?: string
    name: string
    country: string
    city?: string
    website?: string
  }) => {
    setLocalError(null)
    if (item.id) {
      onSelect({ id: item.id, name: item.name, country: item.country })
      setQuery(`${item.name} (${item.country})`)
      setOpen(false)
      setAddingCustom(false)
      return
    }

    setSaving(true)
    try {
      const res = await fetch("/api/universities/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: item.name,
          country: item.country || "International",
          city: item.city || "",
          website: item.website || "",
        }),
      })
      const data = (await res.json()) as {
        university?: { id: string; name: string; country: string }
        error?: string
      }
      if (!res.ok || !data.university?.id) {
        setLocalError(data.error || "Could not save university.")
        return
      }
      onSelect({
        id: data.university.id,
        name: data.university.name,
        country: data.university.country,
      })
      setQuery(`${data.university.name} (${data.university.country})`)
      setOpen(false)
      setAddingCustom(false)
      setCustomCountry("")
    } catch {
      setLocalError("Could not reach server. Please try again.")
    } finally {
      setSaving(false)
    }
  }

  const handleClear = () => {
    onSelect(null)
    setQuery("")
    setResults([])
    setAddingCustom(false)
    setLocalError(null)
    setOpen(true)
  }

  return (
    <div ref={wrapRef} className="relative space-y-1.5 min-w-0">
      {label && (
        <label htmlFor={id} className="block text-[13px] font-medium text-[var(--pw-ink)]">
          {label}
        </label>
      )}

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--pw-ink-muted)]"
          aria-hidden="true"
        />
        <input
          id={id}
          type="text"
          value={query}
          disabled={saving}
          autoComplete="off"
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value)
            if (valueId) onSelect(null)
            setOpen(true)
            setAddingCustom(false)
            setLocalError(null)
          }}
          className={cn(
            "w-full h-10 rounded-[12px] border bg-[var(--pw-surface)] pl-9 pr-9 text-[13.5px] text-[var(--pw-ink)] placeholder:text-[var(--pw-ink-muted)]",
            "focus:outline-none focus:ring-2 focus:ring-[var(--pw-orange)] focus:border-[var(--pw-orange)] transition-colors",
            error || localError ? "border-[var(--pw-danger)]" : "border-[var(--pw-border-strong)]"
          )}
        />
        {(saving || loading) && (
          <span
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 flex items-center justify-center"
            aria-hidden="true"
          >
            <Loader2 className="h-4 w-4 animate-spin text-[var(--pw-ink-muted)]" />
          </span>
        )}
        {!saving && !loading && (valueId || query) && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear university"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full inline-flex items-center justify-center text-[var(--pw-ink-muted)] hover:text-[var(--pw-ink)] hover:bg-black/5 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {(error || localError) && (
        <p role="alert" className="text-[12px] text-[var(--pw-danger)]">
          {localError || error}
        </p>
      )}

      {open && !valueId && query.trim().length >= 2 && (
        <div className="absolute left-0 right-0 z-[80] mt-1 max-h-64 overflow-y-auto rounded-[14px] border border-[#8F8270]/30 bg-[#FBF6EE] shadow-[0_18px_40px_rgba(45,37,28,0.22)] divide-y divide-[#8F8270]/15">
          {loading && results.length === 0 ? (
            <div className="px-3.5 py-3 text-[12.5px] text-[#6B665F] flex items-center gap-2">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Searching universities worldwide…
            </div>
          ) : results.length > 0 ? (
            results.map((item, idx) => (
              <button
                key={`${item.id || item.name}-${item.country}-${idx}`}
                type="button"
                disabled={saving}
                onClick={() => void commitUniversity(item)}
                className="w-full text-left px-3.5 py-2.5 hover:bg-[#E99445]/12 transition-colors flex items-start justify-between gap-2 cursor-pointer"
              >
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-[#33312E] break-words">
                    {item.name}
                  </span>
                  <span className="flex items-center gap-1 text-[11.5px] text-[#6B665F] mt-0.5">
                    <Globe className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{[item.city, item.country].filter(Boolean).join(", ")}</span>
                  </span>
                </span>
                {item.source === "saved" && (
                  <span className="shrink-0 rounded-full bg-[#59AD58]/16 px-2 py-0.5 text-[10.5px] font-semibold text-[#256D24]">
                    Saved
                  </span>
                )}
              </button>
            ))
          ) : (
            <div className="px-3.5 py-2.5 text-[12.5px] text-[#6B665F]">
              No matching university found online.
            </div>
          )}

          {/* Custom fallback for smaller/unlisted colleges */}
          <div className="p-2 bg-[#F5EDE1]/70">
            {!addingCustom ? (
              <button
                type="button"
                onClick={() => setAddingCustom(true)}
                className="w-full flex items-center gap-1.5 rounded-[10px] px-2.5 py-2 text-[12.5px] font-semibold text-[#B45D14] hover:bg-[#E99445]/14 cursor-pointer text-left"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="break-words min-w-0">
                  Add &ldquo;{query.trim()}&rdquo;
                </span>
              </button>
            ) : (
              <div className="space-y-2 p-1">
                <input
                  type="text"
                  value={customCountry}
                  onChange={(e) => setCustomCountry(e.target.value)}
                  placeholder="Country (e.g. United Kingdom, Canada)"
                  className="w-full h-9 rounded-[10px] border border-[#8F8270]/30 bg-white px-3 text-[12.5px] text-[#33312E] focus:outline-none focus:ring-2 focus:ring-[#E99445]"
                />
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setAddingCustom(false)}
                    className="rounded-full px-3 py-1 text-[12px] font-medium text-[#6B665F] hover:bg-black/5 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      void commitUniversity({
                        name: query.trim(),
                        country: customCountry.trim() || "International",
                      })
                    }
                    className="rounded-full bg-[#E99445] px-3.5 py-1 text-[12px] font-semibold text-white hover:bg-[#DF8633] cursor-pointer"
                  >
                    {saving ? "Saving…" : "Use University"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
