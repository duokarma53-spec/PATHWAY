import { NextRequest, NextResponse } from "next/server";
import { getTrustedServerSupabase } from "@/lib/security/server";
import {
  type InstitutionItem,
  type StreamId,
  matchesCourseKeywords,
} from "@/lib/counselling-wizard-data";

export const dynamic = "force-dynamic";

const VALID_STREAMS = new Set<StreamId>(["Science", "Commerce", "Arts"]);
const STOP_WORDS = new Set(["of", "the", "and", "in", "for", "at", "on", "to"]);

function buildAcronyms(name: string): string[] {
  const tokens = name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length < 2) return [];
  const full = tokens.map((t) => t[0]).join("");
  const significant = tokens
    .filter((t) => !STOP_WORDS.has(t))
    .map((t) => t[0])
    .join("");
  return Array.from(new Set([full, significant].filter((a) => a.length >= 2)));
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

function scoreFieldMatch(query: string, queryTokens: string[], inst: InstitutionItem): number {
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

  // Token-level prefix & bounded typo tolerance (e.g. "karnatka" -> "karnataka")
  const haystackTokens = [
    ...nameLower.replace(/[^a-z0-9\s]/g, " ").split(/\s+/),
    ...cityLower.replace(/[^a-z0-9\s]/g, " ").split(/\s+/),
    ...countryLower.replace(/[^a-z0-9\s]/g, " ").split(/\s+/),
    ...coursesLower.flatMap((c) => c.replace(/[^a-z0-9\s]/g, " ").split(/\s+/)),
  ].filter((t) => t.length >= 2);

  let tokenHits = 0;
  let tokenScore = 0;

  for (const qt of queryTokens) {
    if (qt.length < 2) continue;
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

  if (tokenHits > 0 && tokenHits === queryTokens.filter((t) => t.length >= 2).length) {
    return tokenScore;
  }

  return 0;
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const rawStream = (searchParams.get("stream") || "").trim() as StreamId;
  const course = (searchParams.get("course") || "").trim();
  const preference = (searchParams.get("preference") || "").trim();
  const location = (searchParams.get("location") || "").trim();
  const rawQuery = (searchParams.get("q") || "").trim();
  const query = rawQuery.toLowerCase().slice(0, 100);
  const queryTokens = query.replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);

  const stream: StreamId | "" = VALID_STREAMS.has(rawStream) ? rawStream : "";

  try {
    const supabase = getTrustedServerSupabase();
    const { data, error } = await supabase
      .from("universities")
      .select("id, name, country, city, popular_courses, partner_status")
      .order("name", { ascending: true });

    if (error) {
      console.error("[/api/institutions] Supabase error:", error.code, error.message);
      return NextResponse.json(
        { ok: false, error: "Unable to load institutions right now. Please try again." },
        { status: 500 }
      );
    }

    if (!data || data.length === 0) {
      return NextResponse.json({
        ok: true,
        institutions: [],
        availableLocations: [],
        source: "supabase_empty",
      });
    }

    const allRows: InstitutionItem[] = data
      .map((row) => ({
        id: String(row.id),
        name: String(row.name || "").trim(),
        country: String(row.country || "").trim(),
        city: String(row.city || "").trim(),
        popularCourses: Array.isArray(row.popular_courses)
          ? row.popular_courses.map((c: unknown) => String(c || "").trim()).filter(Boolean)
          : [],
        partnerStatus: row.partner_status ? String(row.partner_status) : undefined,
      }))
      .filter((r) => Boolean(r.name));

    const isDomestic = preference === "Domestic";
    const isInternational = preference === "International";

    const byPreference = allRows.filter((row) => {
      const cLower = row.country.toLowerCase();
      if (isDomestic) return cLower === "india";
      if (isInternational) return cLower !== "india";
      return true;
    });

    const availableLocations = Array.from(
      new Set(
        byPreference
          .map((row) => (isDomestic ? row.city : row.country))
          .filter(Boolean)
      )
    ).sort();

    const skipLocation =
      !location || location.toLowerCase().startsWith("open to any");

    const byLocation = skipLocation
      ? byPreference
      : byPreference.filter((row) => {
          const target = location.toLowerCase();
          return (
            row.country.toLowerCase() === target ||
            row.city.toLowerCase().includes(target)
          );
        });

    const hasCourseFilter = Boolean(course && course !== "Other");

    // Annotate every candidate with verified course match status & search relevance score
    const scored = byLocation.map((row) => {
      const matchingCourses = matchesCourseKeywords(
        row.popularCourses,
        stream,
        course
      );
      const courseVerified = hasCourseFilter
        ? matchingCourses.length > 0
        : row.popularCourses.length > 0;
      const searchScore = query ? scoreFieldMatch(query, queryTokens, row) : 0;

      return {
        ...row,
        matchingCourses,
        courseVerified,
        searchScore,
      };
    });

    const filtered = query
      ? // Active live search: allow matching by name/alias/acronym/city/country/course
        // even when course metadata is incomplete, while prioritizing verified course matches
        scored
          .filter((row) => row.searchScore > 0)
          .sort((a, b) => {
            if (a.courseVerified !== b.courseVerified) {
              return a.courseVerified ? -1 : 1;
            }
            if (b.searchScore !== a.searchScore) {
              return b.searchScore - a.searchScore;
            }
            return a.name.localeCompare(b.name);
          })
          .slice(0, 25)
      : // No search query yet: only show strictly course-matched institutions
        scored
          .filter((row) => (hasCourseFilter ? row.courseVerified : true))
          .sort((a, b) => a.name.localeCompare(b.name))
          .slice(0, 20);

    return NextResponse.json({
      ok: true,
      institutions: filtered.map((item) => ({
        id: item.id,
        name: item.name,
        country: item.country,
        city: item.city,
        popularCourses: item.popularCourses,
        partnerStatus: item.partnerStatus,
        matchingCourses: item.matchingCourses,
        courseVerified: item.courseVerified,
      })),
      availableLocations,
      source: "supabase",
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to load institutions right now. Please try again." },
      { status: 500 }
    );
  }
}
