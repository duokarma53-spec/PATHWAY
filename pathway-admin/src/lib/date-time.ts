/**
 * India Standard Time (Asia/Kolkata) formatting and conversion utilities.
 * Display formats: "05 Oct 2026" and "11:30 AM".
 */

export const IST_TIMEZONE = "Asia/Kolkata"

export function toIstDateKey(input: string | Date): string {
  const d = typeof input === "string" ? new Date(input) : input
  if (Number.isNaN(d.getTime())) return ""
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d)
}

export function toIstTime24(input: string | Date): string {
  const d = typeof input === "string" ? new Date(input) : input
  if (Number.isNaN(d.getTime())) return ""
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(d)
  const hh = parts.find((p) => p.type === "hour")?.value || "00"
  const mm = parts.find((p) => p.type === "minute")?.value || "00"
  return `${hh === "24" ? "00" : hh}:${mm}`
}

export function formatIstDate(input: string | Date | null | undefined): string {
  if (!input) return "—"
  const d =
    typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input)
      ? new Date(`${input}T00:00:00+05:30`)
      : typeof input === "string"
      ? new Date(input)
      : input
  if (Number.isNaN(d.getTime())) return "—"
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: IST_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d)
}

export function formatIstTime(input: string | Date | null | undefined): string {
  if (!input) return "—"
  if (typeof input === "string" && /^\d{2}:\d{2}$/.test(input)) {
    const [hhRaw, mm] = input.split(":")
    const hh = Number(hhRaw)
    if (Number.isNaN(hh)) return "—"
    const suffix = hh >= 12 ? "PM" : "AM"
    const h12 = hh % 12 === 0 ? 12 : hh % 12
    return `${String(h12).padStart(2, "0")}:${mm} ${suffix}`
  }
  const d = typeof input === "string" ? new Date(input) : input
  if (Number.isNaN(d.getTime())) return "—"
  return new Intl.DateTimeFormat("en-US", {
    timeZone: IST_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d)
}

export function combineIstDateTimeToIso(dateKey: string, time24: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !/^\d{2}:\d{2}$/.test(time24)) {
    return null
  }
  const d = new Date(`${dateKey}T${time24}:00+05:30`)
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString()
}
