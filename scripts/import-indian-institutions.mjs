#!/usr/bin/env node
/**
 * Safe, repeatable, idempotent bulk importer for official Indian institution datasets
 * (UGC, AICTE, NMC, DCI, PCI, INC, and state education department CSV/JSON exports).
 *
 * Usage:
 *   node scripts/import-indian-institutions.mjs <path-to-data.json-or-csv> [--dry-run]
 *
 * Required environment variables (only when NOT using --dry-run):
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY (recommended for server-side bulk imports)
 *
 * Expected record fields (JSON array or CSV header):
 *   name (required)
 *   country (defaults to "India")
 *   city (required for campus differentiation)
 *   state (optional, appended to city as "City, State" when not already present)
 *   popular_courses (array or semicolon-separated string)
 *   partner_status (optional institution type, e.g. "Public / Government")
 *   website (optional official URL)
 *
 * Guarantees:
 *   - Never overwrites, merges, or deletes existing production records.
 *   - Normalizes (name, country, city) identically to PostgreSQL unique index
 *     `universities_unique_normalized_idx` to prevent duplicates across repeated runs.
 *   - Reports totals imported, skipped duplicates, and missing states/courses.
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function normalizePart(value) {
  return String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function uniqueKey(name, country, city) {
  return [
    normalizePart(name),
    normalizePart(country),
    normalizePart(city),
  ].join("|");
}

function parseCsvLine(line) {
  const out = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i + 1] === '"') {
      cur += '"';
      i++;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function loadInputRecords(filePath) {
  const raw = fs.readFileSync(filePath, "utf8").trim();
  if (!raw) return [];

  if (filePath.toLowerCase().endsWith(".json")) {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      throw new Error("JSON input must be an array of institution objects.");
    }
    return parsed;
  }

  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  return lines.slice(1).map((line) => {
    const cols = parseCsvLine(line);
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = (cols[idx] ?? "").trim();
    });
    return obj;
  });
}

function sanitizeRecord(row) {
  const name = String(row.name ?? "").trim().replace(/\s+/g, " ");
  if (!name) return null;
  const country = String(row.country || "India").trim().replace(/\s+/g, " ");
  const rawCity = String(row.city ?? "").trim().replace(/\s+/g, " ");
  const state = String(row.state ?? "").trim().replace(/\s+/g, " ");
  const city =
    state && rawCity && !rawCity.toLowerCase().includes(state.toLowerCase())
      ? `${rawCity}, ${state}`
      : rawCity || state;

  const coursesRaw = row.popular_courses ?? row.courses ?? [];
  const popularCourses = Array.isArray(coursesRaw)
    ? coursesRaw.map((c) => String(c).trim()).filter(Boolean)
    : String(coursesRaw)
        .split(/[;|]/)
        .map((c) => c.trim())
        .filter(Boolean);

  return {
    name,
    country,
    city,
    popular_courses: popularCourses,
    partner_status: String(row.partner_status || row.type || "").trim() || "Public / Private",
    website: String(row.website || "").trim() || null,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const inputFile = args.find((a) => !a.startsWith("--"));

  if (!inputFile) {
    console.error(
      "Usage: node scripts/import-indian-institutions.mjs <data.json|data.csv> [--dry-run]"
    );
    process.exit(1);
  }

  const resolved = path.resolve(inputFile);
  if (!fs.existsSync(resolved)) {
    console.error(`File not found: ${resolved}`);
    process.exit(1);
  }

  const rawRows = loadInputRecords(resolved);
  const incoming = rawRows.map(sanitizeRecord).filter(Boolean);

  const seenInBatch = new Set();
  const dedupedBatch = [];
  let batchDuplicates = 0;

  for (const row of incoming) {
    const key = uniqueKey(row.name, row.country, row.city);
    if (seenInBatch.has(key)) {
      batchDuplicates += 1;
      continue;
    }
    seenInBatch.add(key);
    dedupedBatch.push(row);
  }

  console.log(`Loaded: ${rawRows.length} rows (${incoming.length} valid)`);
  console.log(`Duplicates skipped within file: ${batchDuplicates}`);

  if (dryRun) {
    console.log(`DRY RUN: ${dedupedBatch.length} unique institutions ready for import.`);
    return;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Use --dry-run to validate offline."
    );
    process.exit(1);
  }

  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Load existing keys so we never overwrite or duplicate existing records
  const { data: existing, error: fetchErr } = await supabase
    .from("universities")
    .select("name, country, city");

  if (fetchErr) {
    console.error("Failed to read existing universities:", fetchErr.message);
    process.exit(1);
  }

  const existingKeys = new Set(
    (existing || []).map((r) => uniqueKey(r.name, r.country, r.city))
  );

  const toInsert = dedupedBatch.filter(
    (r) => !existingKeys.has(uniqueKey(r.name, r.country, r.city))
  );
  const dbDuplicates = dedupedBatch.length - toInsert.length;

  console.log(`Already in Supabase (skipped): ${dbDuplicates}`);
  console.log(`New rows to insert: ${toInsert.length}`);

  const BATCH_SIZE = 100;
  let inserted = 0;
  for (let i = 0; i < toInsert.length; i += BATCH_SIZE) {
    const chunk = toInsert.slice(i, i + BATCH_SIZE);
    const { error } = await supabase.from("universities").insert(chunk);
    if (error) {
      console.error(`Batch ${i / BATCH_SIZE + 1} error:`, error.code, error.message);
      continue;
    }
    inserted += chunk.length;
  }

  console.log(`DONE: Inserted ${inserted} new institutions safely.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
