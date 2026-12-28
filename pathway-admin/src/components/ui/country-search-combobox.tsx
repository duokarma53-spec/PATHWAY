"use client"

import * as React from "react"
import { Check, Globe, Search, X } from "lucide-react"
import { cn } from "@/lib/utils"

const POPULAR_FIRST = [
  "United Kingdom",
  "Canada",
  "United States",
  "Australia",
  "Germany",
  "Ireland",
  "New Zealand",
  "India",
  "United Arab Emirates",
  "France",
  "Netherlands",
  "Singapore",
  "Italy",
  "Spain",
  "Switzerland",
  "Sweden",
  "Georgia",
  "Russia",
  "Poland",
  "Malaysia",
]

const ALL_COUNTRIES_RAW = [
  "Afghanistan", "Albania", "Algeria", "Andorra", "Angola", "Antigua and Barbuda",
  "Argentina", "Armenia", "Australia", "Austria", "Azerbaijan", "Bahamas", "Bahrain",
  "Bangladesh", "Barbados", "Belarus", "Belgium", "Belize", "Benin", "Bhutan", "Bolivia",
  "Bosnia and Herzegovina", "Botswana", "Brazil", "Brunei", "Bulgaria", "Burkina Faso",
  "Burundi", "Cabo Verde", "Cambodia", "Cameroon", "Canada", "Central African Republic",
  "Chad", "Chile", "China", "Colombia", "Comoros", "Congo", "Costa Rica", "Croatia",
  "Cuba", "Cyprus", "Czech Republic", "Denmark", "Djibouti", "Dominica",
  "Dominican Republic", "Ecuador", "Egypt", "El Salvador", "Equatorial Guinea", "Eritrea",
  "Estonia", "Eswatini", "Ethiopia", "Fiji", "Finland", "France", "Gabon", "Gambia",
  "Georgia", "Germany", "Ghana", "Greece", "Grenada", "Guatemala", "Guinea",
  "Guinea-Bissau", "Guyana", "Haiti", "Honduras", "Hungary", "Iceland", "India",
  "Indonesia", "Iran", "Iraq", "Ireland", "Israel", "Italy", "Jamaica", "Japan", "Jordan",
  "Kazakhstan", "Kenya", "Kiribati", "Kosovo", "Kuwait", "Kyrgyzstan", "Laos", "Latvia",
  "Lebanon", "Lesotho", "Liberia", "Libya", "Liechtenstein", "Lithuania", "Luxembourg",
  "Madagascar", "Malawi", "Malaysia", "Maldives", "Mali", "Malta", "Marshall Islands",
  "Mauritania", "Mauritius", "Mexico", "Micronesia", "Moldova", "Monaco", "Mongolia",
  "Montenegro", "Morocco", "Mozambique", "Myanmar", "Namibia", "Nauru", "Nepal",
  "Netherlands", "New Zealand", "Nicaragua", "Niger", "Nigeria", "North Korea",
  "North Macedonia", "Norway", "Oman", "Pakistan", "Palau", "Palestine", "Panama",
  "Papua New Guinea", "Paraguay", "Peru", "Philippines", "Poland", "Portugal", "Qatar",
  "Romania", "Russia", "Rwanda", "Saint Kitts and Nevis", "Saint Lucia",
  "Saint Vincent and the Grenadines", "Samoa", "San Marino", "Sao Tome and Principe",
  "Saudi Arabia", "Senegal", "Serbia", "Seychelles", "Sierra Leone", "Singapore",
  "Slovakia", "Slovenia", "Solomon Islands", "Somalia", "South Africa", "South Korea",
  "South Sudan", "Spain", "Sri Lanka", "Sudan", "Suriname", "Sweden", "Switzerland",
  "Syria", "Taiwan", "Tajikistan", "Tanzania", "Thailand", "Timor-Leste", "Togo", "Tonga",
  "Trinidad and Tobago", "Tunisia", "Turkey", "Turkmenistan", "Tuvalu", "Uganda",
  "Ukraine", "United Arab Emirates", "United Kingdom", "United States", "Uruguay",
  "Uzbekistan", "Vanuatu", "Vatican City", "Venezuela", "Vietnam", "Yemen", "Zambia",
  "Zimbabwe", "Not decided yet",
]

export const ALL_WORLD_COUNTRIES: string[] = Array.from(
  new Set([...POPULAR_FIRST, ...ALL_COUNTRIES_RAW])
)

interface CountrySearchComboboxProps {
  id?: string
  label?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  error?: string
  allowAllOption?: boolean
}

export function CountrySearchCombobox({
  id,
  label,
  value,
  onChange,
  placeholder = "Search any country...",
  error,
  allowAllOption = false,
}: CountrySearchComboboxProps) {
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState(value === "ALL" ? "" : value)
  const wrapRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    setQuery(value === "ALL" ? "" : value)
  }, [value])

  React.useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
        setQuery(value === "ALL" ? "" : value)
      }
    }
    document.addEventListener("mousedown", onOutside)
    return () => document.removeEventListener("mousedown", onOutside)
  }, [value])

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q || q === value.trim().toLowerCase()) {
      return ALL_WORLD_COUNTRIES
    }
    return ALL_WORLD_COUNTRIES.filter((c) => c.toLowerCase().includes(q))
  }, [query, value])

  const trimmed = query.trim()
  const exactMatch = ALL_WORLD_COUNTRIES.some(
    (c) => c.toLowerCase() === trimmed.toLowerCase()
  )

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
          autoComplete="off"
          placeholder={allowAllOption ? "All Countries (search...)" : placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          className={cn(
            "w-full h-10 rounded-[12px] border bg-[var(--pw-surface)] pl-9 pr-9 text-[16px] sm:text-[13.5px] text-[var(--pw-ink)] placeholder:text-[var(--pw-ink-muted)]",
            "focus:outline-none focus:ring-2 focus:ring-[var(--pw-orange)] focus:border-[var(--pw-orange)] transition-colors",
            error ? "border-[var(--pw-danger)]" : "border-[var(--pw-border-strong)]"
          )}
        />
        {(query || (allowAllOption && value !== "ALL")) && (
          <button
            type="button"
            onClick={() => {
              setQuery("")
              onChange(allowAllOption ? "ALL" : "")
              setOpen(true)
            }}
            aria-label="Clear country"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full inline-flex items-center justify-center text-[var(--pw-ink-muted)] hover:text-[var(--pw-ink)] hover:bg-black/5 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="text-[12px] text-[var(--pw-danger)]">
          {error}
        </p>
      )}

      {open && (
        <div className="absolute left-0 right-0 z-[80] mt-1 max-h-60 overflow-y-auto rounded-[14px] border border-[#8F8270]/30 bg-[#FBF6EE] shadow-[0_18px_40px_rgba(45,37,28,0.22)] divide-y divide-[#8F8270]/12">
          {allowAllOption && (
            <button
              type="button"
              onClick={() => {
                onChange("ALL")
                setQuery("")
                setOpen(false)
              }}
              className="w-full text-left px-3.5 py-2 text-[13px] font-medium text-[#33312E] hover:bg-[#E99445]/12 flex items-center justify-between gap-2 cursor-pointer"
            >
              <span>All Countries</span>
              {value === "ALL" && <Check className="h-3.5 w-3.5 text-[#B45D14]" />}
            </button>
          )}

          {filtered.slice(0, 60).map((country) => (
            <button
              key={country}
              type="button"
              onClick={() => {
                onChange(country)
                setQuery(country)
                setOpen(false)
              }}
              className="w-full text-left px-3.5 py-2 text-[13px] text-[#33312E] hover:bg-[#E99445]/12 flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Globe className="h-3.5 w-3.5 text-[#8F8270] shrink-0" aria-hidden="true" />
                <span className="truncate">{country}</span>
              </span>
              {value === country && (
                <Check className="h-3.5 w-3.5 text-[#B45D14] shrink-0" aria-hidden="true" />
              )}
            </button>
          ))}

          {trimmed.length >= 2 && !exactMatch && (
            <button
              type="button"
              onClick={() => {
                onChange(trimmed)
                setQuery(trimmed)
                setOpen(false)
              }}
              className="w-full text-left px-3.5 py-2.5 text-[12.5px] font-semibold text-[#B45D14] bg-[#F5EDE1]/75 hover:bg-[#E99445]/16 cursor-pointer"
            >
              Use &ldquo;{trimmed}&rdquo;
            </button>
          )}
        </div>
      )}
    </div>
  )
}
