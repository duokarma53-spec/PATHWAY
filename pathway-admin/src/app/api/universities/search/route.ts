import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireCrmOwner } from "@/lib/auth/verify-owner";

export const dynamic = "force-dynamic";

interface SearchResultItem {
  id?: string;
  name: string;
  country: string;
  city: string;
  website?: string;
  source: "saved" | "global";
}

const regionNames =
  typeof Intl !== "undefined" && typeof Intl.DisplayNames !== "undefined"
    ? new Intl.DisplayNames(["en"], { type: "region" })
    : null;

function countryFromCode(code: string | null | undefined): string {
  const clean = (code || "").trim().toUpperCase();
  if (!clean) return "International";
  try {
    return regionNames?.of(clean) || clean;
  } catch {
    return clean;
  }
}

function dedupeKey(name: string, country: string): string {
  return `${name.trim().toLowerCase()}|${country.trim().toLowerCase()}`;
}

export async function GET(req: NextRequest) {
  const auth = await requireCrmOwner();
  if (!auth.ok) return auth.response;

  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  if (q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  const results: SearchResultItem[] = [];
  const seen = new Set<string>();

  const supabase = await createClient();

  const [dbRes, globalRes] = await Promise.allSettled([
    supabase
      .from("universities")
      .select("id, name, country, city, website")
      .ilike("name", `%${q.replace(/[%_,]/g, "")}%`)
      .order("name", { ascending: true })
      .limit(12),
    fetch(
      `https://api.openalex.org/institutions?search=${encodeURIComponent(q)}&filter=type:education&per-page=12&select=display_name,country_code,geo,homepage_url`,
      {
        signal: AbortSignal.timeout(4000),
        headers: { Accept: "application/json" },
      }
    ).then((r) => (r.ok ? r.json() : null)),
  ]);

  if (dbRes.status === "fulfilled" && dbRes.value.data) {
    for (const row of dbRes.value.data) {
      const name = String(row.name || "").trim();
      const country = String(row.country || "International").trim();
      if (!name) continue;
      const key = dedupeKey(name, country);
      if (seen.has(key)) continue;
      seen.add(key);
      results.push({
        id: row.id,
        name,
        country,
        city: String(row.city || "").trim(),
        website: row.website || undefined,
        source: "saved",
      });
    }
  }

  if (
    globalRes.status === "fulfilled" &&
    globalRes.value &&
    Array.isArray(globalRes.value.results)
  ) {
    for (const inst of globalRes.value.results) {
      const name = String(inst.display_name || "").trim();
      if (!name) continue;
      const country = countryFromCode(inst.country_code);
      const city = String(inst.geo?.city || "").trim();
      const key = dedupeKey(name, country);
      if (seen.has(key)) continue;
      seen.add(key);
      results.push({
        name,
        country,
        city,
        website: typeof inst.homepage_url === "string" ? inst.homepage_url : undefined,
        source: "global",
      });
    }
  }

  return NextResponse.json({ results: results.slice(0, 10) });
}

export async function POST(req: NextRequest) {
  const auth = await requireCrmOwner();
  if (!auth.ok) return auth.response;

  let body: { name?: unknown; country?: unknown; city?: unknown; website?: unknown };
  try {
    body = (await req.json()) as {
      name?: unknown;
      country?: unknown;
      city?: unknown;
      website?: unknown;
    };
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const name = String(body.name || "").trim();
  const country = String(body.country || "International").trim() || "International";
  const city = String(body.city || "").trim() || null;
  const website = String(body.website || "").trim() || null;

  if (name.length < 2) {
    return NextResponse.json({ error: "University name is required." }, { status: 400 });
  }

  const supabase = await createClient();

  // Reuse existing record if name + country match (prevents duplicates)
  const { data: existing } = await supabase
    .from("universities")
    .select("id, name, country, city")
    .ilike("name", name)
    .ilike("country", country)
    .limit(1)
    .maybeSingle();

  if (existing?.id) {
    return NextResponse.json({ university: existing });
  }

  const { data: created, error } = await supabase
    .from("universities")
    .insert([
      {
        name,
        country,
        city,
        website,
        partner_status: "Direct Partner",
      },
    ])
    .select("id, name, country, city")
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: "Could not save university. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({ university: created });
}
