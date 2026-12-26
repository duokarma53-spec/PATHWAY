import { NextRequest, NextResponse } from "next/server";
import { createClient as createAdminClient, type SupabaseClient } from "@supabase/supabase-js";
import { createClient as createSsrClient } from "@/lib/supabase/server";
import { requireCrmOwner } from "@/lib/auth/verify-owner";
import { collectEducationFeeds, isSimilarHeadline } from "@/lib/news/aggregator";
import { toFriendlyErrorMessage } from "@/lib/errors/friendly-error";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

async function runSyncWithClient(supabase: SupabaseClient) {
  const nowIso = new Date().toISOString();

  // 1. Fetch & parse permitted official and education publisher RSS/Atom feeds
  const { records, feedsOk, feedsFailed, errors } = await collectEducationFeeds();

  // If ALL feeds failed, keep cached articles intact and record error status
  if (feedsOk === 0 && records.length === 0) {
    await supabase
      .from("news_sync_status")
      .upsert(
        {
          id: "global",
          last_synced_at: nowIso,
          last_status: "error",
          error_message: errors.join("; ") || "All feeds unreachable",
          updated_at: nowIso,
        },
        { onConflict: "id" }
      );
    return NextResponse.json(
      { ok: false, error: "All feeds failed; existing cached updates preserved", errors },
      { status: 502 }
    );
  }

  // 2. Check existing rows to deduplicate by url_hash AND recent similar headlines
  const { data: existingRows, error: fetchErr } = await supabase
    .from("news_updates")
    .select("url_hash, headline")
    .order("published_at", { ascending: false })
    .limit(400);

  if (fetchErr) {
    return NextResponse.json(
      { ok: false, error: toFriendlyErrorMessage(fetchErr, "Could not read education updates.") },
      { status: 500 }
    );
  }

  const existingHashes = new Set((existingRows || []).map((r) => r.url_hash));
  const existingHeadlines = (existingRows || []).map((r) => String(r.headline || ""));

  const toInsert = records.filter((rec) => {
    if (existingHashes.has(rec.url_hash)) return false;
    if (existingHeadlines.some((h) => isSimilarHeadline(h, rec.headline))) return false;
    existingHashes.add(rec.url_hash);
    existingHeadlines.push(rec.headline);
    return true;
  });

  let insertedCount = 0;
  if (toInsert.length > 0) {
    const { data: insertedData, error: insertErr } = await supabase
      .from("news_updates")
      .upsert(toInsert, { onConflict: "url_hash", ignoreDuplicates: true })
      .select("id");

    if (insertErr) {
      await supabase.from("news_sync_status").upsert(
        {
          id: "global",
          last_synced_at: nowIso,
          last_status: "error",
          error_message: toFriendlyErrorMessage(insertErr, "Sync storage error."),
          updated_at: nowIso,
        },
        { onConflict: "id" }
      );
      return NextResponse.json(
        { ok: false, error: toFriendlyErrorMessage(insertErr, "Could not save synced updates.") },
        { status: 500 }
      );
    }
    insertedCount = insertedData?.length ?? toInsert.length;
  }

  // 3. Remove unfeatured expired content according to expiry rules
  const { data: expiredRemoved } = await supabase
    .from("news_updates")
    .delete()
    .lt("expires_at", nowIso)
    .eq("is_featured", false)
    .select("id");

  const expiredCount = expiredRemoved?.length ?? 0;

  // 4. Update genuine sync status row
  await supabase.from("news_sync_status").upsert(
    {
      id: "global",
      last_synced_at: nowIso,
      last_success_at: nowIso,
      last_status: feedsFailed > 0 ? "partial" : "ok",
      articles_fetched: records.length,
      articles_inserted: insertedCount,
      articles_expired: expiredCount,
      error_message: errors.length > 0 ? errors.join("; ") : null,
      updated_at: nowIso,
    },
    { onConflict: "id" }
  );

  return NextResponse.json({
    ok: true,
    syncedAt: nowIso,
    feedsOk,
    feedsFailed,
    fetched: records.length,
    inserted: insertedCount,
    expiredRemoved: expiredCount,
    errors,
  });
}

async function handleSync(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");

  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) {
      return NextResponse.json(
        { error: "Missing SUPABASE_SERVICE_ROLE_KEY for scheduled cron sync" },
        { status: 500 }
      );
    }
    const adminSupabase = createAdminClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    return runSyncWithClient(adminSupabase);
  }

  const auth = await requireCrmOwner();
  if (!auth.ok) return auth.response;

  const ownerSupabase = await createSsrClient();
  return runSyncWithClient(ownerSupabase);
}

export async function GET(req: NextRequest) {
  return handleSync(req);
}

export async function POST(req: NextRequest) {
  return handleSync(req);
}
