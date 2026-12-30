import { NextRequest, NextResponse } from "next/server";
import { getTrustedServerSupabase } from "@/lib/security/server";
import {
  type InstitutionItem,
  type StreamId,
  matchesCourseKeywords,
} from "@/lib/counselling-wizard-data";

export const dynamic = "force-dynamic";

const VALID_STREAMS = new Set<StreamId>(["Science", "Commerce", "Arts"]);

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const rawStream = (searchParams.get("stream") || "").trim() as StreamId;
  const course = (searchParams.get("course") || "").trim();
  const preference = (searchParams.get("preference") || "").trim();
  const location = (searchParams.get("location") || "").trim();
  const search = (searchParams.get("q") || "").trim().toLowerCase();

  const stream: StreamId | "" = VALID_STREAMS.has(rawStream) ? rawStream : "";

  try {
    const supabase = getTrustedServerSupabase();
    const { data, error } = await supabase
      .from("universities")
      .select("id, name, country, city, popular_courses, partner_status")
      .order("name", { ascending: true });

    if (error || !data) {
      return NextResponse.json({
        ok: true,
        institutions: [],
        availableLocations: [],
        source: "supabase_empty",
      });
    }

    const allRows: InstitutionItem[] = data.map((row) => ({
      id: String(row.id),
      name: String(row.name || "").trim(),
      country: String(row.country || "").trim(),
      city: String(row.city || "").trim(),
      popularCourses: Array.isArray(row.popular_courses)
        ? row.popular_courses.map((c: unknown) => String(c || "").trim()).filter(Boolean)
        : [],
      partnerStatus: row.partner_status ? String(row.partner_status) : undefined,
    })).filter((r) => Boolean(r.name));

    // Filter strictly by Domestic vs International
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

    // Filter by selected state/country (unless "Open to any ...")
    const skipLocation =
      !location ||
      location.toLowerCase().startsWith("open to any");

    const byLocation = skipLocation
      ? byPreference
      : byPreference.filter((row) => {
          const target = location.toLowerCase();
          return (
            row.country.toLowerCase() === target ||
            row.city.toLowerCase().includes(target)
          );
        });

    // Filter strictly to institutions that offer a matching course (never fabricate matches)
    const matched = byLocation
      .map((row) => {
        const matchingCourses = matchesCourseKeywords(
          row.popularCourses,
          stream,
          course
        );
        return {
          ...row,
          matchingCourses,
        };
      })
      .filter((row) => {
        if (course && course !== "Other") {
          return row.matchingCourses.length > 0;
        }
        return true;
      })
      .filter((row) => {
        if (!search) return true;
        return (
          row.name.toLowerCase().includes(search) ||
          row.city.toLowerCase().includes(search) ||
          row.country.toLowerCase().includes(search) ||
          row.popularCourses.some((c) => c.toLowerCase().includes(search))
        );
      });

    return NextResponse.json({
      ok: true,
      institutions: matched,
      availableLocations,
      source: "supabase",
    });
  } catch {
    return NextResponse.json({
      ok: true,
      institutions: [],
      availableLocations: [],
      source: "unavailable",
    });
  }
}
