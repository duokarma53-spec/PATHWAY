import type { InstitutionItem } from "@/lib/counselling-wizard-data";

const STOP_WORDS = new Set(["of", "the", "and", "in", "for", "at", "on", "to"]);

// Recognised institutional abbreviations mapped to official full-name phrases
const ABBREVIATION_ALIASES: Array<{ abbr: string; phrase: string }> = [
  { abbr: "aiims", phrase: "all india institute of medical sciences" },
  { abbr: "cmc", phrase: "christian medical college" },
  { abbr: "afmc", phrase: "armed forces medical college" },
  { abbr: "mamc", phrase: "maulana azad medical college" },
  { abbr: "kgmu", phrase: "king george's medical university" },
  { abbr: "kmc", phrase: "kasturba medical college" },
  { abbr: "bjmc", phrase: "b. j. medical college" },
  { abbr: "jipmer", phrase: "jawaharlal institute of postgraduate medical education and research" },
  { abbr: "gmc", phrase: "government medical college" },
  { abbr: "pgimer", phrase: "postgraduate institute of medical education and research" },
  { abbr: "kem", phrase: "gordhandas sunderdas medical college" },
  { abbr: "mmc", phrase: "madras medical college" },
  { abbr: "bhu", phrase: "banaras hindu university" },
];

export function buildAcronyms(name: string): string[] {
  const lower = name.toLowerCase();
  const acronyms = new Set<string>();

  // Extract explicit parenthetical abbreviations like (AIIMS), (BJMC), (JIPMER)
  for (const match of lower.matchAll(/\(([a-z0-9&-]{2,10})\)/g)) {
    acronyms.add(match[1]);
  }

  const tokens = lower
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length >= 2) {
    acronyms.add(tokens.map((t) => t[0]).join(""));
    acronyms.add(tokens.filter((t) => !STOP_WORDS.has(t)).map((t) => t[0]).join(""));
  }

  // Add recognised official abbreviations when full name is present
  for (const alias of ABBREVIATION_ALIASES) {
    if (lower.includes(alias.phrase)) {
      acronyms.add(alias.abbr);
    }
  }

  return Array.from(acronyms).filter((a) => a.length >= 2);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

export function scoreFieldMatch(
  query: string,
  queryTokens: string[],
  inst: InstitutionItem
): number {
  if (!query) return 0;
  const nameLower = inst.name.toLowerCase();
  const cityLower = inst.city.toLowerCase();
  const countryLower = inst.country.toLowerCase();
  const coursesLower = inst.popularCourses.map((c) => c.toLowerCase());
  const acronyms = buildAcronyms(inst.name);

  let score = 0;

  // Direct phrase matches (highest relevance)
  if (nameLower === query) score = Math.max(score, 120);
  else if (nameLower.startsWith(query)) score = Math.max(score, 100);
  else if (nameLower.includes(query)) score = Math.max(score, 85);

  if (acronyms.some((a) => a === query)) score = Math.max(score, 95);
  else if (acronyms.some((a) => a.startsWith(query) && query.length >= 2)) score = Math.max(score, 75);

  if (cityLower.startsWith(query) || countryLower.startsWith(query)) score = Math.max(score, 80);
  else if (cityLower.includes(query) || countryLower.includes(query)) score = Math.max(score, 68);

  if (coursesLower.some((c) => c.includes(query))) score = Math.max(score, 72);

  if (score > 0) return score;

  // Token-level prefix & bounded typo tolerance (e.g. "aiims delhi", "karnatka" -> "karnataka")
  const haystackTokens = [
    ...nameLower.replace(/[^a-z0-9\s]/g, " ").split(/\s+/),
    ...cityLower.replace(/[^a-z0-9\s]/g, " ").split(/\s+/),
    ...countryLower.replace(/[^a-z0-9\s]/g, " ").split(/\s+/),
    ...coursesLower.flatMap((c) => c.replace(/[^a-z0-9\s]/g, " ").split(/\s+/)),
    ...acronyms,
  ].filter((t) => t.length >= 2);

  const usableQueryTokens = queryTokens.filter((t) => t.length >= 2);
  if (usableQueryTokens.length === 0) return 0;

  let tokenHits = 0;
  let tokenScore = 0;

  for (const qt of usableQueryTokens) {
    const prefixHit = haystackTokens.some((ht) => ht.startsWith(qt));
    if (prefixHit) {
      tokenHits += 1;
      tokenScore += 35;
      continue;
    }
    const maxDist = qt.length >= 7 ? 2 : qt.length >= 4 ? 1 : 0;
    if (maxDist > 0) {
      const fuzzyHit = haystackTokens.some(
        (ht) =>
          Math.abs(ht.length - qt.length) <= maxDist &&
          levenshtein(qt, ht) <= maxDist
      );
      if (fuzzyHit) {
        tokenHits += 1;
        tokenScore += 22;
      }
    }
  }

  if (tokenHits === usableQueryTokens.length) {
    return tokenScore;
  }

  return 0;
}
