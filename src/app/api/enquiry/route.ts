import { NextRequest, NextResponse } from "next/server";
import {
  checkMemIdempotencyOrDuplicate,
  enforceRateLimit,
  extractClientIp,
  getRateLimitConfig,
  getTrustedServerSupabase,
  hasSuspiciousPayload,
  hashIdentifier,
  logSecurityEvent,
  markMemSubmission,
  sanitizePlainText,
  verifySignedChallenge,
  verifyTurnstileIfConfigured,
} from "@/lib/security/server";
import {
  COURSES_BY_STREAM,
  type StreamId,
} from "@/lib/counselling-wizard-data";
import { POLICY_VERSION } from "@/lib/policy-content";

export const dynamic = "force-dynamic";

const ALLOWED_FIELDS = new Set([
  "fullName",
  "firstName",
  "lastName",
  "phone",
  "email",
  "interestedService",
  "stream",
  "course",
  "courseOther",
  "studyPreference",
  "preferredLocation",
  "selectedInstitutions",
  "notDecidedYet",
  "openToSuggestions",
  "message",
  "privacyConsent",
  "marketingConsent",
  "policyVersion",
  "policyAcknowledged",
  "isUnder18",
  "guardianName",
  "guardianRelationship",
  "guardianConsent",
  "challengeToken",
  "turnstileToken",
  "idempotencyKey",
  "website", // honeypot
]);

const VALID_STREAMS = new Set<StreamId>(["Science", "Commerce", "Arts"]);
const VALID_PREFERENCES = new Set(["Domestic", "International"]);
const VALID_GUARDIAN_RELATIONSHIPS = new Set(["Parent", "Legal Guardian", "Other"]);

const LEGACY_SERVICES = new Set([
  "University selection",
  "Application guidance",
  "Overseas education",
  "Visa assistance",
  "Pre-departure support",
  "Medical admissions",
  "Not decided yet",
]);

export async function POST(req: NextRequest) {
  const rawLength = Number(req.headers.get("content-length") || 0);
  if (rawLength > 8192) {
    return NextResponse.json({ error: "Request payload too large." }, { status: 413 });
  }

  let rawText = "";
  try {
    rawText = await req.text();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (Buffer.byteLength(rawText, "utf8") > 8192) {
    return NextResponse.json({ error: "Request payload too large." }, { status: 413 });
  }

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawText);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Invalid object");
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  // Enforce data minimization strictly by rejecting unpermitted extra fields
  for (const key of Object.keys(body)) {
    if (!ALLOWED_FIELDS.has(key)) {
      return NextResponse.json(
        { error: "Unexpected or unpermitted field in submission." },
        { status: 400 }
      );
    }
  }

  const supabase = getTrustedServerSupabase();
  const ip = extractClientIp(req);
  const ipHash = hashIdentifier(ip);

  // 1. Honeypot check
  if (typeof body.website === "string" && body.website.trim() !== "") {
    await logSecurityEvent(supabase, "bot_blocked", "warn", "/api/enquiry", ipHash, {
      reason: "honeypot",
    });
    return NextResponse.json({ error: "Submission rejected." }, { status: 400 });
  }

  // 2. Human challenge & speed / replay protection
  const challengeCheck = verifySignedChallenge(String(body.challengeToken || ""));
  if (!challengeCheck.ok) {
    await logSecurityEvent(supabase, "bot_blocked", "warn", "/api/enquiry", ipHash, {
      reason: challengeCheck.reason,
    });
    return NextResponse.json({ error: challengeCheck.reason }, { status: 400 });
  }

  // 3. Server-side CAPTCHA verification (Turnstile when configured)
  const turnstile = await verifyTurnstileIfConfigured(
    typeof body.turnstileToken === "string" ? body.turnstileToken : undefined,
    ip
  );
  if (!turnstile.ok) {
    await logSecurityEvent(supabase, "captcha_failed", "warn", "/api/enquiry", ipHash);
    return NextResponse.json({ error: turnstile.reason }, { status: 400 });
  }

  // 4. Input extraction & validation
  const firstName = sanitizePlainText(String(body.firstName || ""), 60);
  const lastName = sanitizePlainText(String(body.lastName || ""), 60);
  const rawFullName = sanitizePlainText(String(body.fullName || ""), 120);
  const fullName = (firstName || lastName)
    ? sanitizePlainText(`${firstName} ${lastName}`, 120)
    : rawFullName;

  const isWizardPayload =
    body.stream !== undefined ||
    body.course !== undefined ||
    body.studyPreference !== undefined ||
    body.firstName !== undefined;

  if (isWizardPayload) {
    if (firstName.length < 1) {
      return NextResponse.json({ error: "Please enter your first name." }, { status: 400 });
    }
    if (lastName.length < 1) {
      return NextResponse.json({ error: "Please enter your last name." }, { status: 400 });
    }
  } else if (fullName.length < 2) {
    return NextResponse.json({ error: "Please enter your full name." }, { status: 400 });
  }

  const phone = sanitizePlainText(String(body.phone || ""), 25);
  const email = sanitizePlainText(String(body.email || ""), 180);
  const message = sanitizePlainText(String(body.message || ""), 800);

  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) {
    return NextResponse.json({ error: "Please enter a valid contact number." }, { status: 400 });
  }

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }

  // Wizard structured selections validation
  let serviceValue = "Not decided yet";
  let combinedMessage = message;
  const suspiciousValues: string[] = [fullName, phone, email, message];

  if (isWizardPayload) {
    const stream = sanitizePlainText(String(body.stream || ""), 30) as StreamId;
    if (!VALID_STREAMS.has(stream)) {
      return NextResponse.json({ error: "Please select a valid stream." }, { status: 400 });
    }

    const course = sanitizePlainText(String(body.course || ""), 80);
    const validCourses = new Set(COURSES_BY_STREAM[stream].map((c) => c.id));
    if (!course || !validCourses.has(course)) {
      return NextResponse.json({ error: "Please select a course for your chosen stream." }, { status: 400 });
    }

    const courseOther = sanitizePlainText(String(body.courseOther || ""), 120);
    if (course === "Other" && courseOther.length < 2) {
      return NextResponse.json(
        { error: "Please tell us which course you are interested in." },
        { status: 400 }
      );
    }

    const studyPreference = sanitizePlainText(String(body.studyPreference || ""), 30);
    if (!VALID_PREFERENCES.has(studyPreference)) {
      return NextResponse.json(
        { error: "Please select Domestic or International study preference." },
        { status: 400 }
      );
    }

    const preferredLocation = sanitizePlainText(String(body.preferredLocation || ""), 80);
    const notDecidedYet = body.notDecidedYet === true;

    let selectedInstitutions: string[] = [];
    if (Array.isArray(body.selectedInstitutions)) {
      selectedInstitutions = Array.from(
        new Set(
          body.selectedInstitutions
            .slice(0, 10)
            .map((item) => sanitizePlainText(String(item || ""), 120))
            .filter(Boolean)
        )
      );
    }

    if (!notDecidedYet && selectedInstitutions.length === 0) {
      return NextResponse.json(
        {
          error:
            "Please enter at least one preferred university or college, or select “I haven't decided yet”.",
        },
        { status: 400 }
      );
    }

    suspiciousValues.push(courseOther, preferredLocation, ...selectedInstitutions);

    const effectiveCourse = course === "Other" ? courseOther : course;
    serviceValue = `${stream} · ${effectiveCourse} (${studyPreference})`.slice(0, 80);

    const summaryLines = [
      `Stream: ${stream}`,
      `Course: ${effectiveCourse}`,
      `Study Preference: ${studyPreference === "Domestic" ? "Domestic (India)" : "International (Study Abroad)"}`,
      preferredLocation ? `Preferred ${studyPreference === "Domestic" ? "State" : "Country"}: ${preferredLocation}` : null,
      notDecidedYet
        ? "Preferred Institutions: Not decided yet (counsellor guidance requested)"
        : selectedInstitutions.length > 0
          ? `Preferred Institutions: ${selectedInstitutions.join(", ")}`
          : "Preferred Institutions: Not specified",
    ].filter(Boolean);

    const summaryBlock = summaryLines.join(" | ");
    combinedMessage = message
      ? `${summaryBlock}\n\nStudent Message: ${message}`.slice(0, 800)
      : summaryBlock.slice(0, 800);
  } else {
    const interestedService = sanitizePlainText(String(body.interestedService || "Not decided yet"), 80);
    serviceValue = LEGACY_SERVICES.has(interestedService) ? interestedService : "Not decided yet";
  }

  if (hasSuspiciousPayload(suspiciousValues)) {
    await logSecurityEvent(supabase, "validation_failed", "high", "/api/enquiry", ipHash, {
      reason: "suspicious_pattern",
    });
    return NextResponse.json({ error: "Invalid characters in submission." }, { status: 400 });
  }

  // 5. Server-side consent & minor parental consent enforcement
  if (body.privacyConsent !== true) {
    return NextResponse.json(
      { error: "Please agree to the Privacy Policy before submitting your enquiry." },
      { status: 400 }
    );
  }

  const policyVersion = sanitizePlainText(String(body.policyVersion || ""), 20);
  if (policyVersion !== POLICY_VERSION) {
    return NextResponse.json(
      { error: "Privacy Policy version changed. Please refresh and review." },
      { status: 400 }
    );
  }

  const isUnder18 = body.isUnder18 === true;
  const guardianName = sanitizePlainText(String(body.guardianName || ""), 120);
  const rawRel = sanitizePlainText(String(body.guardianRelationship || ""), 60);
  const guardianRelationship = VALID_GUARDIAN_RELATIONSHIPS.has(rawRel) ? rawRel : "";
  const guardianConsent = body.guardianConsent === true;

  if (isUnder18) {
    if (guardianName.length < 2 || !guardianRelationship || !guardianConsent) {
      return NextResponse.json(
        {
          error:
            "For students under 18, parent/guardian name, relationship, and verifiable guardian consent are required.",
        },
        { status: 400 }
      );
    }
  }

  // 6. Rate limiting
  const rlCfg = getRateLimitConfig("enquiry");
  const phoneBucket = `enquiry:phone:${hashIdentifier(digits)}`;
  const ipBucket = `enquiry:ip:${ipHash}`;

  const phoneAllowed = await enforceRateLimit(
    supabase,
    phoneBucket,
    rlCfg.maxPerBucket,
    rlCfg.windowSec
  );
  const ipAllowed = await enforceRateLimit(
    supabase,
    ipBucket,
    process.env.TURNSTILE_SECRET_KEY ? rlCfg.sharedIpCeiling : rlCfg.maxPerBucket,
    rlCfg.windowSec
  );

  if (!phoneAllowed || !ipAllowed) {
    await logSecurityEvent(supabase, "rate_limited", "warn", "/api/enquiry", ipHash, {
      phoneBlocked: !phoneAllowed,
      ipBlocked: !ipAllowed,
    });
    return NextResponse.json(
      { error: "Please wait a few minutes and re-submit the form." },
      {
        status: 429,
        headers: { "Retry-After": String(rlCfg.windowSec) },
      }
    );
  }

  // 7. Idempotency & Duplicate Check
  const idempotencyKey =
    sanitizePlainText(String(body.idempotencyKey || ""), 80) || `${ipHash}:${Date.now()}`;
  const submissionDigest = hashIdentifier(
    `${digits}|${fullName.toLowerCase()}|${serviceValue}|${combinedMessage.toLowerCase().slice(0, 120)}`
  );

  const memCheck = checkMemIdempotencyOrDuplicate(idempotencyKey, submissionDigest);
  if (memCheck === "idempotent") {
    return NextResponse.json({
      ok: true,
      idempotent: true,
      message: "Your enquiry has already been received.",
    });
  }
  if (memCheck === "duplicate") {
    await logSecurityEvent(supabase, "duplicate_submission", "info", "/api/enquiry", ipHash);
    return NextResponse.json(
      {
        error:
          "A matching enquiry was just submitted. Please wait a few minutes and re-submit the form.",
      },
      { status: 409 }
    );
  }

  // 8. Persist safely via SECURITY DEFINER RPC (zero breaking DB changes)
  const { data: rpcResult, error: rpcErr } = await supabase.rpc("submit_public_enquiry", {
    p_full_name: fullName,
    p_phone: phone,
    p_email: email || null,
    p_service: serviceValue,
    p_message: combinedMessage,
    p_idempotency_key: idempotencyKey,
    p_submission_digest: submissionDigest,
    p_policy_version: POLICY_VERSION,
    p_consent_given: true,
    p_marketing_consent: body.marketingConsent === true,
    p_policy_acknowledged: body.policyAcknowledged === true,
    p_is_under_18: isUnder18,
    p_guardian_name: isUnder18 ? guardianName : null,
    p_guardian_relationship: isUnder18 ? guardianRelationship : null,
    p_guardian_consent: isUnder18 ? guardianConsent : false,
  });

  if (rpcErr) {
    console.error("[/api/enquiry] submit_public_enquiry RPC error:", rpcErr.code, rpcErr.message);
    if (rpcErr.code === "23505") {
      return NextResponse.json(
        {
          error:
            "A similar enquiry was already received. Please wait a few minutes and re-submit the form.",
        },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Please wait a few minutes and re-submit the form." },
      { status: 500 }
    );
  }

  if (rpcResult?.duplicate) {
    return NextResponse.json(
      {
        error:
          "A matching enquiry was already received. Please wait a few minutes and re-submit the form.",
      },
      { status: 409 }
    );
  }

  markMemSubmission(idempotencyKey, submissionDigest);

  // Fire-and-forget push notification dispatch to CRM laptops & phones
  const crmBaseUrl = process.env.CRM_APP_URL?.trim().replace(/\/+$/, "");
  const pushSecret = process.env.INTERNAL_PUSH_SECRET?.trim();
  if (!crmBaseUrl || !pushSecret) {
    console.warn(
      "[/api/enquiry] Push webhook skipped: missing CRM_APP_URL or INTERNAL_PUSH_SECRET on website deployment."
    );
  } else {
    try {
      const pushRes = await fetch(`${crmBaseUrl}/api/notifications/webhook`, {
        method: "POST",
        // Allow enough time for serverless cold start so phone push is never aborted early
        signal: AbortSignal.timeout(6500),
        headers: {
          "Content-Type": "application/json",
          "x-pathway-push-secret": pushSecret,
        },
        body: JSON.stringify({
          title: `New Inquiry: ${fullName}`,
          body: `${serviceValue}. Tap to view and reply.`,
          url: "/leads",
          tag: `lead-${idempotencyKey}`,
        }),
      });
      if (!pushRes.ok) {
        const errBody = await pushRes.text().catch(() => "");
        console.error(
          "[/api/enquiry] Push webhook failed:",
          pushRes.status,
          errBody.slice(0, 200)
        );
      }
    } catch (pushErr) {
      console.error(
        "[/api/enquiry] Push webhook request error:",
        pushErr instanceof Error ? pushErr.message : "unknown"
      );
    }
  }

  return NextResponse.json({
    ok: true,
    message: "Your enquiry has been received. A counsellor will contact you.",
  });
}
