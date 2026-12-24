import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";

// Configurable limits (with safe defaults matching Phase 2 table)
export function getRateLimitConfig(kind: "enquiry" | "privacy" | "newsletter") {
  const windowSec = Math.max(
    60,
    Number(process.env.RATE_LIMIT_WINDOW_SECONDS || 600) || 600
  );
  if (kind === "newsletter") {
    return {
      maxPerBucket: Math.max(1, Number(process.env.NEWSLETTER_RATE_LIMIT_MAX || 5) || 5),
      sharedIpCeiling: Math.max(5, Number(process.env.SHARED_IP_BURST_MAX || 15) || 15),
      windowSec,
    };
  }
  if (kind === "privacy") {
    return {
      maxPerBucket: Math.max(1, Number(process.env.PRIVACY_RATE_LIMIT_MAX || 5) || 5),
      sharedIpCeiling: Math.max(5, Number(process.env.SHARED_IP_BURST_MAX || 15) || 15),
      windowSec,
    };
  }
  return {
    maxPerBucket: Math.max(1, Number(process.env.ENQUIRY_RATE_LIMIT_MAX || 3) || 3),
    sharedIpCeiling: Math.max(3, Number(process.env.SHARED_IP_BURST_MAX || 12) || 12),
    windowSec,
  };
}

export function getTrustedServerSupabase(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error("Server configuration incomplete");
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function getSigningSecret(): string {
  return (
    process.env.FORM_SIGNING_SECRET ||
    process.env.CRON_SECRET ||
    `${process.env.NEXT_PUBLIC_SUPABASE_URL || "pathway"}:${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "secret"}`
  );
}

export function extractClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();
  return "127.0.0.1";
}

export function hashIdentifier(raw: string): string {
  const salt = process.env.RATE_LIMIT_SALT || process.env.NEXT_PUBLIC_SUPABASE_URL || "pathway-salt";
  return createHash("sha256").update(`${salt}:${raw}`).digest("hex");
}

export function sanitizePlainText(input: string, maxLen: number): string {
  return input
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

const SUSPICIOUS_PATTERNS = [
  /<\s*script/i,
  /javascript\s*:/i,
  /on(error|load|click|mouseover)\s*=/i,
  /union\s+all\s+select|union\s+select|drop\s+table|insert\s+into\s+.*values/i,
];

export function hasSuspiciousPayload(values: string[]): boolean {
  return values.some((v) => SUSPICIOUS_PATTERNS.some((rx) => rx.test(v)));
}

export function createSignedChallenge(): { token: string; turnstileSiteKey: string | null } {
  const issuedAt = Date.now();
  const nonce = randomBytes(12).toString("hex");
  const payload = `${issuedAt}.${nonce}`;
  const sig = createHmac("sha256", getSigningSecret()).update(payload).digest("hex");
  return {
    token: `${payload}.${sig}`,
    turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || null,
  };
}

export function verifySignedChallenge(
  token: string,
  minHumanMs = 1500,
  maxAgeMs = 3600_000
): { ok: boolean; reason?: string } {
  const parts = String(token || "").split(".");
  if (parts.length !== 3) return { ok: false, reason: "Malformed security token" };
  const [tsStr, nonce, sig] = parts;
  if (!/^\d+$/.test(tsStr) || !/^[a-f0-9]{24}$/.test(nonce) || !/^[a-f0-9]{64}$/.test(sig)) {
    return { ok: false, reason: "Invalid security token format" };
  }
  const expectedSig = createHmac("sha256", getSigningSecret())
    .update(`${tsStr}.${nonce}`)
    .digest("hex");

  const sigBuf = Buffer.from(sig, "hex");
  const expBuf = Buffer.from(expectedSig, "hex");
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return { ok: false, reason: "Invalid security signature" };
  }

  const elapsed = Date.now() - Number(tsStr);
  if (elapsed < minHumanMs) {
    return { ok: false, reason: "Submission sent too quickly. Please review and try again." };
  }
  if (elapsed > maxAgeMs) {
    return { ok: false, reason: "Security token expired. Please refresh and submit again." };
  }
  return { ok: true };
}

export async function verifyTurnstileIfConfigured(
  turnstileToken: string | undefined,
  remoteIp: string
): Promise<{ ok: boolean; reason?: string }> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    return { ok: true };
  }
  if (!turnstileToken) {
    return { ok: false, reason: "Please complete the human verification check." };
  }
  try {
    const formData = new URLSearchParams();
    formData.set("secret", secret);
    formData.set("response", turnstileToken);
    formData.set("remoteip", remoteIp);

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: formData,
      signal: AbortSignal.timeout(5000),
    });
    const data = (await res.json()) as { success?: boolean };
    if (!data.success) {
      return { ok: false, reason: "Verification check failed. Please retry." };
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: "Unable to verify security check right now." };
  }
}

// In-memory fallback rate limiter + duplicate digest cache (works alongside Supabase RPC)
const memBuckets = new Map<string, { count: number; windowStart: number }>();
const memIdempotency = new Map<string, { createdAt: number }>();
const memDuplicates = new Map<string, number>();

function checkMemRateLimit(bucketKey: string, limit: number, windowSec: number): boolean {
  const now = Date.now();
  const entry = memBuckets.get(bucketKey);
  if (!entry || now - entry.windowStart > windowSec * 1000) {
    memBuckets.set(bucketKey, { count: 1, windowStart: now });
    if (memBuckets.size > 2000) {
      const oldestKey = memBuckets.keys().next().value;
      if (oldestKey) memBuckets.delete(oldestKey);
    }
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

export async function enforceRateLimit(
  supabase: SupabaseClient,
  bucketKey: string,
  limit: number,
  windowSec: number
): Promise<boolean> {
  // Always guard locally in process first
  if (!checkMemRateLimit(bucketKey, limit, windowSec)) {
    return false;
  }
  // Enforce persistently across serverless instances via Supabase RPC if available
  try {
    const { data, error } = await supabase.rpc("check_and_increment_rate_limit", {
      p_bucket_key: bucketKey,
      p_limit: limit,
      p_window_seconds: windowSec,
    });
    if (!error && typeof data === "boolean") {
      return data;
    }
  } catch {
    // Fallback to in-memory limiter if migration hasn't run yet
  }
  return true;
}

export function checkMemIdempotencyOrDuplicate(
  idempotencyKey: string,
  digest: string
): "ok" | "idempotent" | "duplicate" {
  const now = Date.now();
  const existingIdem = memIdempotency.get(idempotencyKey);
  if (existingIdem && now - existingIdem.createdAt < 3600_000) {
    return "idempotent";
  }
  const existingDup = memDuplicates.get(digest);
  if (existingDup && now - existingDup < 15 * 60_000) {
    return "duplicate";
  }
  return "ok";
}

export function markMemSubmission(idempotencyKey: string, digest: string) {
  const now = Date.now();
  memIdempotency.set(idempotencyKey, { createdAt: now });
  memDuplicates.set(digest, now);
}

export async function logSecurityEvent(
  supabase: SupabaseClient,
  eventType: string,
  severity: "info" | "warn" | "high",
  route: string,
  bucketHash: string,
  metadata: Record<string, unknown> = {}
) {
  try {
    await supabase.from("security_events").insert([
      {
        event_type: eventType,
        severity,
        route,
        bucket_hash: bucketHash,
        metadata,
      },
    ]);
  } catch {
    // Do not break primary flow if telemetry table isn't migrated yet
  }
}
