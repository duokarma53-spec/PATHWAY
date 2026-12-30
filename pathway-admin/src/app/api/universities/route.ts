import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireCrmOwner } from "@/lib/auth/verify-owner";
import { findDuplicateUniversity } from "@/lib/universities/duplicate-utils";

export const dynamic = "force-dynamic";

const DUPLICATE_MESSAGE = "This institution already exists in the directory.";

interface UniversityPayload {
  id?: string;
  name: string;
  country: string;
  city: string;
  global_ranking?: number;
  popular_courses?: string[];
  tuition_range?: string;
  scholarships_available?: string;
  website?: string;
  partner_status?: string;
}

function cleanField(value: unknown, fallback = ""): string {
  return String(value ?? fallback)
    .trim()
    .replace(/\s+/g, " ");
}

function parsePayload(raw: Record<string, unknown>): {
  ok: true;
  data: UniversityPayload;
} | {
  ok: false;
  error: string;
} {
  const name = cleanField(raw.name);
  const country = cleanField(raw.country, "United Kingdom");
  const city = cleanField(raw.city);

  if (!name) {
    return { ok: false, error: "University name is required." };
  }
  if (!city) {
    return { ok: false, error: "City is required." };
  }

  const popularCourses = Array.isArray(raw.popular_courses)
    ? raw.popular_courses.map((c) => cleanField(c)).filter(Boolean)
    : ["Business", "Computer Science"];

  return {
    ok: true,
    data: {
      id: raw.id ? String(raw.id).trim() : undefined,
      name,
      country,
      city,
      global_ranking: Number(raw.global_ranking) || 50,
      popular_courses: popularCourses.length > 0 ? popularCourses : ["Business", "Computer Science"],
      tuition_range: cleanField(raw.tuition_range, "Contact counsellor") || "Contact counsellor",
      scholarships_available:
        cleanField(raw.scholarships_available, "Merit scholarships available") ||
        "Merit scholarships available",
      website: cleanField(raw.website, "https://example.edu") || "https://example.edu",
      partner_status: cleanField(raw.partner_status, "Public Research") || "Public Research",
    },
  };
}

export async function POST(req: NextRequest) {
  const auth = await requireCrmOwner();
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = parsePayload(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { name, country, city, ...rest } = parsed.data;
  const supabase = await createClient();

  // Application-level normalized duplicate check (name + country + city)
  const { data: existingRows, error: checkErr } = await supabase
    .from("universities")
    .select("*")
    .ilike("name", `%${name.replace(/[%_,]/g, "")}%`);

  if (checkErr) {
    console.error("[/api/universities] check error:", checkErr.code, checkErr.message);
    return NextResponse.json({ error: "Unable to verify university record right now." }, { status: 500 });
  }

  const duplicate = findDuplicateUniversity(existingRows || [], {
    name,
    country,
    city,
  });

  if (duplicate) {
    return NextResponse.json(
      { error: DUPLICATE_MESSAGE, existing: duplicate },
      { status: 409 }
    );
  }

  const { data, error } = await supabase
    .from("universities")
    .insert([{ name, country, city, ...rest }])
    .select()
    .single();

  if (error) {
    // Handle concurrent duplicate inserts caught by PostgreSQL unique index
    if (error.code === "23505") {
      const { data: refreshed } = await supabase
        .from("universities")
        .select("*")
        .ilike("name", `%${name.replace(/[%_,]/g, "")}%`);
      const existing = findDuplicateUniversity(refreshed || [], {
        name,
        country,
        city,
      });
      return NextResponse.json(
        { error: DUPLICATE_MESSAGE, existing: existing || undefined },
        { status: 409 }
      );
    }
    console.error("[/api/universities] insert error:", error.code, error.message);
    return NextResponse.json({ error: "Unable to save university right now." }, { status: 500 });
  }

  return NextResponse.json({ data }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireCrmOwner();
  if (!auth.ok) return auth.response;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = parsePayload(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const { id, name, country, city, ...rest } = parsed.data;
  if (!id) {
    return NextResponse.json({ error: "University ID is required." }, { status: 400 });
  }

  const supabase = await createClient();

  const { data: existingRows, error: checkErr } = await supabase
    .from("universities")
    .select("*")
    .ilike("name", `%${name.replace(/[%_,]/g, "")}%`);

  if (checkErr) {
    console.error("[/api/universities] check error:", checkErr.code, checkErr.message);
    return NextResponse.json({ error: "Unable to verify university record right now." }, { status: 500 });
  }

  const duplicate = findDuplicateUniversity(
    existingRows || [],
    { name, country, city },
    id
  );

  if (duplicate) {
    return NextResponse.json(
      { error: DUPLICATE_MESSAGE, existing: duplicate },
      { status: 409 }
    );
  }

  const { data, error } = await supabase
    .from("universities")
    .update({ name, country, city, ...rest })
    .eq("id", id)
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: DUPLICATE_MESSAGE }, { status: 409 });
    }
    console.error("[/api/universities] update error:", error.code, error.message);
    return NextResponse.json({ error: "Unable to update university right now." }, { status: 500 });
  }

  return NextResponse.json({ data });
}
