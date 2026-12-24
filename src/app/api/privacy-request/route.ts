import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import {
  enforceRateLimit,
  extractClientIp,
  getRateLimitConfig,
  getTrustedServerSupabase,
  hasSuspiciousPayload,
  hashIdentifier,
  logSecurityEvent,
  sanitizePlainText,
  verifySignedChallenge,
} from "@/lib/security/server";
import { POLICY_VERSION } from "@/lib/policy-content";

export const dynamic = "force-dynamic";

const ALLOWED_TYPES = new Set([
  "access",
  "correction",
  "deletion",
  "consent_withdrawal",
  "marketing_unsubscribe",
  "grievance",
]);

export async function POST(req: NextRequest) {
  let rawText = "";
  try {
    rawText = await req.text();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (Buffer.byteLength(rawText, "utf8") > 8192) {
    return NextResponse.json({ error: "Request payload too large." }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const supabase = getTrustedServerSupabase();
  const ipHash = hashIdentifier(extractClientIp(req));

  if (typeof body.website === "string" && body.website.trim() !== "") {
    return NextResponse.json({ error: "Submission rejected." }, { status: 400 });
  }

  const challengeCheck = verifySignedChallenge(String(body.challengeToken || ""), 1000);
  if (!challengeCheck.ok) {
    return NextResponse.json({ error: challengeCheck.reason }, { status: 400 });
  }

  const rlCfg = getRateLimitConfig("privacy");
  const allowed = await enforceRateLimit(
    supabase,
    `privacy:ip:${ipHash}`,
    rlCfg.maxPerBucket,
    rlCfg.windowSec
  );
  if (!allowed) {
    await logSecurityEvent(supabase, "rate_limited", "warn", "/api/privacy-request", ipHash);
    return NextResponse.json(
      { error: "Too many requests. Please wait 10 minutes before submitting another request." },
      { status: 429, headers: { "Retry-After": String(rlCfg.windowSec) } }
    );
  }

  const requestType = sanitizePlainText(String(body.requestType || ""), 40);
  const fullName = sanitizePlainText(String(body.fullName || ""), 120);
  const email = sanitizePlainText(String(body.email || ""), 180);
  const phone = sanitizePlainText(String(body.phone || ""), 25);
  const details = sanitizePlainText(String(body.details || ""), 1200);

  if (!ALLOWED_TYPES.has(requestType)) {
    return NextResponse.json({ error: "Please select a valid request type." }, { status: 400 });
  }
  if (fullName.length < 2) {
    return NextResponse.json({ error: "Please enter your full name." }, { status: 400 });
  }
  if (!email && phone.replace(/\D/g, "").length < 7) {
    return NextResponse.json(
      { error: "Please provide a contact email or phone number so we can verify your request." },
      { status: 400 }
    );
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }
  if (details.length < 5) {
    return NextResponse.json(
      { error: "Please briefly describe your request." },
      { status: 400 }
    );
  }
  if (hasSuspiciousPayload([fullName, email, phone, details])) {
    return NextResponse.json({ error: "Invalid characters in request." }, { status: 400 });
  }

  const refCode = `PRV-${randomBytes(3).toString("hex").toUpperCase()}`;

  const { error } = await supabase.rpc("submit_privacy_request", {
    p_reference_code: refCode,
    p_request_type: requestType,
    p_full_name: fullName,
    p_email: email || null,
    p_phone: phone || null,
    p_details: details,
    p_policy_version: POLICY_VERSION,
  });

  if (error) {
    return NextResponse.json(
      { error: "Unable to record your privacy request right now. Please email pathwayeduconsultancy53@gmail.com." },
      { status: 500 }
    );
  }

  await logSecurityEvent(supabase, "privacy_request", "info", "/api/privacy-request", ipHash, {
    requestType,
    referenceCode: refCode,
  });

  return NextResponse.json({
    ok: true,
    referenceCode: refCode,
    message: `Request recorded (Reference ${refCode}). We will process and respond promptly.`,
  });
}
