"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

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

export interface PublicEducationUpdate {
  id: string;
  headline: string;
  description: string;
  category: EducationCategory;
  published_at: string;
  source_name: string;
  source_type: "official" | "publisher" | "manual" | "third_party";
  article_url: string;
  is_featured: boolean;
  expires_at: string | null;
}

export function getCategoryDisplayLabel(cat: EducationCategory): string {
  return cat === "CUET UG / PG" ? "CUET / PG" : cat;
}

export function getAnnouncementTypeLabel(
  sourceType: PublicEducationUpdate["source_type"]
): string {
  if (sourceType === "official") return "Official announcement";
  if (sourceType === "manual") return "Pathway notice";
  return "Verified bulletin";
}

export interface UpdatesFeedState {
  items: PublicEducationUpdate[];
  lastUpdatedIso: string | null;
  loading: boolean;
  fromCache: boolean;
}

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

function decodeEntitiesOnce(str: string): string {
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

/**
 * Safely normalizes news text by decoding XML/HTML entities (including double-encoded
 * payloads like &amp;nbsp;), stripping HTML markup into plain text, and collapsing whitespace.
 */
export function normalizeNewsText(raw: string | null | undefined): string {
  if (!raw) return "";
  let text = String(raw);
  for (let i = 0; i < 3; i++) {
    const decoded = decodeEntitiesOnce(text).replace(/<[^>]*>/g, " ");
    if (decoded === text) break;
    text = decoded;
  }
  return text.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function normalizeNewsRecord(item: PublicEducationUpdate): PublicEducationUpdate {
  const headline = normalizeNewsText(item.headline);
  const source_name = normalizeNewsText(item.source_name) || "Pathway Education Consultancy";
  let description = normalizeNewsText(item.description);

  const normalizedCheck = description
    .toLowerCase()
    .replace(/^untitled\s+/i, "")
    .trim();
  const normalizedSource = source_name.toLowerCase().trim();

  if (
    !description ||
    description.length < 20 ||
    normalizedCheck === normalizedSource ||
    (normalizedCheck.startsWith(`${normalizedSource} `) && description.length <= normalizedSource.length + 12)
  ) {
    description =
      item.source_type === "official"
        ? `Official announcement from ${source_name}. Open the full update for dates, eligibility, and circular instructions.`
        : `Education update reported by ${source_name}. Open the full update for details and schedule.`;
  }

  return {
    ...item,
    headline,
    description,
    source_name,
  };
}

const CACHE_KEY = "pathway_education_updates_cache_v2";

function readCachedUpdates(): { items: PublicEducationUpdate[]; lastUpdatedIso: string | null } | null {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.items)) return null;
    const nowMs = Date.now();
    const active = (parsed.items as PublicEducationUpdate[])
      .filter((item) => !item.expires_at || new Date(item.expires_at).getTime() > nowMs)
      .map(normalizeNewsRecord);
    return {
      items: active,
      lastUpdatedIso: typeof parsed.lastUpdatedIso === "string" ? parsed.lastUpdatedIso : null,
    };
  } catch {
    return null;
  }
}

function writeCachedUpdates(items: PublicEducationUpdate[], lastUpdatedIso: string | null) {
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify({ items, lastUpdatedIso }));
  } catch {
    // Ignore storage quota errors
  }
}

let sharedPromise: Promise<{
  items: PublicEducationUpdate[];
  lastUpdatedIso: string | null;
  fromCache: boolean;
}> | null = null;
let sharedAt = 0;

async function fetchLiveUpdates(): Promise<{
  items: PublicEducationUpdate[];
  lastUpdatedIso: string | null;
  fromCache: boolean;
}> {
  const now = Date.now();
  // Deduplicate concurrent fetches across Ticker + Section during initial render or 60s window
  if (sharedPromise && now - sharedAt < 60_000) {
    return sharedPromise;
  }
  sharedAt = now;

  sharedPromise = (async () => {
    let timeoutId: number | undefined;
    try {
      const nowIso = new Date().toISOString();
      const updatesQuery = supabase
        .from("news_updates")
        .select(
          "id, headline, description, category, published_at, source_name, source_type, article_url, is_featured, expires_at"
        )
        .eq("verification_status", "approved")
        .or(`expires_at.is.null,expires_at.gt.${nowIso}`)
        .order("is_featured", { ascending: false })
        .order("published_at", { ascending: false })
        .limit(80);

      const syncQuery = supabase
        .from("news_sync_status")
        .select("last_success_at, last_synced_at")
        .eq("id", "global")
        .maybeSingle();

      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutId = window.setTimeout(() => reject(new Error("Request timeout")), 4500);
      });

      const [updatesRes, syncRes] = await Promise.race([
        Promise.all([updatesQuery, syncQuery]),
        timeoutPromise,
      ]);

      if (updatesRes.error) throw updatesRes.error;

      const rawItems = (updatesRes.data || []) as PublicEducationUpdate[];
      const items = rawItems.map(normalizeNewsRecord);
      const lastUpdatedIso =
        syncRes.data?.last_success_at || syncRes.data?.last_synced_at || null;

      writeCachedUpdates(items, lastUpdatedIso);
      return { items, lastUpdatedIso, fromCache: false };
    } catch {
      const cached = readCachedUpdates();
      if (cached) {
        return { ...cached, fromCache: true };
      }
      return { items: [], lastUpdatedIso: null, fromCache: false };
    } finally {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    }
  })();

  return sharedPromise;
}

export function useEducationUpdates(): UpdatesFeedState {
  const [state, setState] = useState<UpdatesFeedState>({
    items: [],
    lastUpdatedIso: null,
    loading: true,
    fromCache: false,
  });

  useEffect(() => {
    let active = true;

    // Immediately show valid cached updates if present while live check runs
    const cached = readCachedUpdates();
    if (cached && cached.items.length > 0) {
      setState({
        items: cached.items,
        lastUpdatedIso: cached.lastUpdatedIso,
        loading: false,
        fromCache: true,
      });
    }

    const load = async (force = false) => {
      if (force) {
        sharedPromise = null;
      }
      const res = await fetchLiveUpdates();
      if (active) {
        setState({ ...res, loading: false });
      }
    };

    load(false);

    // Refresh cached data every 15 minutes while tab stays open
    const intervalId = window.setInterval(() => load(true), 15 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, []);

  return state;
}

export function formatUpdateDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

export function formatLastUpdated(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  })} IST`;
}
