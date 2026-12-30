import { NextRequest, NextResponse } from "next/server";
import { getTrustedServerSupabase } from "@/lib/security/server";
import {
  type InstitutionItem,
  type StreamId,
  matchesCourseKeywords,
} from "@/lib/counselling-wizard-data";
import { scoreFieldMatch } from "@/lib/institution-search";

export const dynamic = "force-dynamic";

const VALID_STREAMS = new Set<StreamId>(["Science", "Commerce", "Arts"]);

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
      if (isDomestic) return cLower === "india" || cLower === "bharat";
      if (isInternational) return cLower !== "india" && cLower !== "bharat";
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

    // Deduplicate results by normalized (name, country, city), keeping the richest/verified record
    const sorted = query
      ? scored
          .filter((row) => row.searchScore > 0)
          .sort((a, b) => {
            if (a.courseVerified !== b.courseVerified) {
              return a.courseVerified ? -1 : 1;
            }
            if (b.searchScore !== a.searchScore) {
              return b.searchScore - a.searchScore;
            }
            if (b.popularCourses.length !== a.popularCourses.length) {
              return b.popularCourses.length - a.popularCourses.length;
            }
            return a.name.localeCompare(b.name);
          })
      : scored
          .filter((row) => (hasCourseFilter ? row.courseVerified : true))
          .sort((a, b) => {
            if (b.popularCourses.length !== a.popularCourses.length) {
              return b.popularCourses.length - a.popularCourses.length;
            }
            return a.name.localeCompare(b.name);
          });

    const seen = new Set<string>();
    const deduped = [];
    for (const item of sorted) {
      const key = [
        item.name.trim().replace(/\s+/g, " ").toLowerCase(),
        item.country.trim().replace(/\s+/g, " ").toLowerCase(),
        item.city.trim().replace(/\s+/g, " ").toLowerCase(),
      ].join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      deduped.push(item);
      if (deduped.length >= (query ? 30 : 25)) break;
    }

    return NextResponse.json({
      ok: true,
      institutions: deduped.map((item) => ({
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
