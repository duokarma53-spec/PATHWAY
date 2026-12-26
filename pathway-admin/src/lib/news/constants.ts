export const EDUCATION_CATEGORIES = [
  "JEE Main",
  "JEE Advanced",
  "NEET UG",
  "CUET UG / PG",
  "UGC NET",
  "IELTS",
  "Study Abroad",
  "University Admissions",
  "Scholarships",
  "Important Education Notifications",
] as const;

export type EducationCategory = (typeof EDUCATION_CATEGORIES)[number];
export type SourceType = "official" | "publisher" | "manual" | "third_party";
export type VerificationStatus = "pending" | "approved" | "rejected";

const NAMED_HTML_ENTITIES: Record<string, string> = {
  nbsp: " ",
  ensp: " ",
  emsp: " ",
  thinsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  rsquo: "\u2019",
  lsquo: "\u2018",
  rdquo: "\u201D",
  ldquo: "\u201C",
  ndash: "\u2013",
  mdash: "\u2014",
  hellip: "\u2026",
  copy: "\u00A9",
  reg: "\u00AE",
  trade: "\u2122",
  bull: "\u2022",
  middot: "\u00B7",
  deg: "\u00B0",
  euro: "\u20AC",
  pound: "\u00A3",
  inr: "\u20B9",
};

function decodeEntitiesPass(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#(\d+);/g, (_, num) => {
      const cp = Number(num);
      return Number.isInteger(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : " ";
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const cp = parseInt(hex, 16);
      return Number.isInteger(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : " ";
    })
    .replace(/&([a-z]+);/gi, (match, name) => {
      const mapped = NAMED_HTML_ENTITIES[name.toLowerCase()];
      return mapped !== undefined ? mapped : match;
    })
    .replace(/\u00A0/g, " ");
}

export function normalizeCleanNewsText(raw: string | null | undefined): string {
  if (!raw) return "";
  let text = String(raw);
  for (let i = 0; i < 3; i++) {
    const next = decodeEntitiesPass(text)
      .replace(/&nbsp;/gi, " ")
      .replace(/<[^>]*>/g, " ");
    if (next === text) break;
    text = next;
  }
  return text.replace(/&nbsp;/gi, " ").replace(/\u00A0/g, " ").replace(/\s+/g, " ").trim();
}

const ORDINARY_PAGE_TITLE_RX =
  /^\s*(?:\d{4}\s+)?(contact(?:\s+us)?|about(?:\s+us)?|privacy(?:\s+policy)?|terms(?:\s+(?:and|&)\s+conditions|\s+of\s+use)?|disclaimer|site\s*map|home(?:\s*page)?|documents|downloads|public\s+notices|archives?|faqs?|log\s*in|sign\s*in|helpline|feedback|gallery|useful\s+links|important\s+links)\s*(?:\||$|-|–|—|:)/i;

/**
 * Flags untitled items, ordinary static navigation pages (e.g. "Contact Us", "Documents",
 * "2026 Public Notices"), broken lowercase fragments, or raw URL titles.
 */
export function getDisallowedNewsReason(
  headline: string,
  description = ""
): string | null {
  const h = normalizeCleanNewsText(headline);
  const d = normalizeCleanNewsText(description);
  if (!h || h.length < 15) return "Too short or empty title";
  if (/\buntitled\b/i.test(h) || /^untitled\b/i.test(d)) {
    return "Untitled item";
  }
  if (ORDINARY_PAGE_TITLE_RX.test(h)) {
    return "Ordinary page (e.g. Contact Us / Documents / Notice index)";
  }
  if (/^[a-z]/.test(h)) {
    return "Incomplete sentence fragment";
  }
  if (/https?:\/\//i.test(h)) {
    return "Contains raw URL in title";
  }
  return null;
}

export function hasEncodedEntities(raw: string | null | undefined): boolean {
  if (!raw) return false;
  return /&(?:nbsp|ensp|emsp|amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/i.test(raw);
}
