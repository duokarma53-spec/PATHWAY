import { createClient } from "@supabase/supabase-js";
import { collectEducationFeeds, isSimilarHeadline } from "../pathway-admin/src/lib/news/aggregator.ts";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const nowIso = new Date().toISOString();
const { records, feedsOk, feedsFailed, errors } = await collectEducationFeeds();

if (feedsOk === 0 && records.length === 0) {
  await supabase.from("news_sync_status").upsert(
    {
      id: "global",
      last_synced_at: nowIso,
      last_status: "error",
      error_message: errors.join("; ") || "All feeds failed",
      updated_at: nowIso,
    },
    { onConflict: "id" }
  );
  console.error("All feeds failed; existing cached updates preserved.", errors);
  process.exit(1);
}

const { data: existingRows, error: fetchErr } = await supabase
  .from("news_updates")
  .select("url_hash, headline")
  .order("published_at", { ascending: false })
  .limit(400);

if (fetchErr) {
  console.error("Failed reading existing news_updates:", fetchErr.message);
  process.exit(1);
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
  const { data: inserted, error: insertErr } = await supabase
    .from("news_updates")
    .upsert(toInsert, { onConflict: "url_hash", ignoreDuplicates: true })
    .select("id");
  if (insertErr) {
    console.error("Insert failed:", insertErr.message);
    process.exit(1);
  }
  insertedCount = inserted?.length ?? toInsert.length;
}

const { data: expiredRemoved } = await supabase
  .from("news_updates")
  .delete()
  .lt("expires_at", nowIso)
  .eq("is_featured", false)
  .select("id");

await supabase.from("news_sync_status").upsert(
  {
    id: "global",
    last_synced_at: nowIso,
    last_success_at: nowIso,
    last_status: feedsFailed > 0 ? "partial" : "ok",
    articles_fetched: records.length,
    articles_inserted: insertedCount,
    articles_expired: expiredRemoved?.length ?? 0,
    error_message: errors.length > 0 ? errors.join("; ") : null,
    updated_at: nowIso,
  },
  { onConflict: "id" }
);

console.log(
  JSON.stringify({
    syncedAt: nowIso,
    feedsOk,
    feedsFailed,
    fetched: records.length,
    inserted: insertedCount,
    expiredRemoved: expiredRemoved?.length ?? 0,
  })
);
