import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { createClient as createServiceClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

const ALLOWED_OWNER_ROLES = ["Super Admin", "Admin"];

async function logFailedLoginAttempt(email: string, attemptCount: number, reason: string) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) return;
    const admin = createServiceClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const emailHash = createHash("sha256").update(email.toLowerCase()).digest("hex").slice(0, 24);
    await admin.from("security_events").insert([
      {
        event_type: "failed_login",
        severity: attemptCount >= 5 ? "high" : "warn",
        route: "/api/auth/login",
        bucket_hash: emailHash,
        metadata: { attemptCount, reason },
      },
    ]);
  } catch {
    // Non-blocking audit telemetry
  }
}

export async function POST(req: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json(
      { ok: false, error: "Server configuration error: missing Supabase credentials." },
      { status: 500 }
    );
  }

  let body: { email?: unknown; password?: unknown };
  try {
    body = (await req.json()) as { email?: unknown; password?: unknown };
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");

  if (!email || !password) {
    return NextResponse.json(
      { ok: false, error: "Please enter both your email address and password." },
      { status: 400 }
    );
  }

  const trackerCookie = req.cookies.get("sec_login_tracker")?.value;
  let failData: { count: number; lockUntil?: number } = { count: 0 };
  if (trackerCookie) {
    try {
      failData = JSON.parse(trackerCookie);
    } catch {}
  }

  if (failData.lockUntil && Date.now() < failData.lockUntil) {
    const minutesRemaining = Math.max(1, Math.ceil((failData.lockUntil - Date.now()) / 60000));
    return NextResponse.json(
      {
        ok: false,
        error: `Too many failed attempts. Wait ${minutesRemaining} minute(s) before retrying.`,
      },
      { status: 429 }
    );
  }

  const pendingCookies: { name: string; value: string; options?: Record<string, unknown> }[] = [];

  const applyPendingCookies = (res: NextResponse) => {
    for (const { name, value, options } of pendingCookies) {
      res.cookies.set(name, value, options);
    }
    return res;
  };

  try {
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return req.cookies.getAll();
        },
        setAll(cookiesToSet) {
          pendingCookies.push(...cookiesToSet);
        },
      },
    });

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      const newCount = (failData.count || 0) + 1;
      const lockUntil = newCount >= 5 ? Date.now() + 5 * 60 * 1000 : undefined;

      await logFailedLoginAttempt(email, newCount, "invalid_credentials");

      const msg = lockUntil
        ? "Too many failed attempts. Wait 5 minutes before retrying."
        : (error?.message || "").toLowerCase().includes("invalid")
          ? "Incorrect email address or password."
          : error?.message || "Unable to sign in. Please check your details.";

      const errRes = NextResponse.json(
        { ok: false, error: msg },
        { status: lockUntil ? 429 : 401 }
      );
      errRes.cookies.set("sec_login_tracker", JSON.stringify({ count: newCount, lockUntil }), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        maxAge: 300,
        sameSite: "lax",
        path: "/",
      });
      return applyPendingCookies(errRes);
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .or(`auth_user_id.eq.${data.user.id},id.eq.${data.user.id}`)
      .maybeSingle();

    if (profileError) {
      await supabase.auth.signOut();
      return applyPendingCookies(
        NextResponse.json(
          { ok: false, error: "Server error while verifying owner account." },
          { status: 500 }
        )
      );
    }

    if (!profile || !ALLOWED_OWNER_ROLES.includes(profile.role)) {
      await supabase.auth.signOut();
      return applyPendingCookies(
        NextResponse.json(
          { ok: false, error: "Access is restricted to authorized owners." },
          { status: 403 }
        )
      );
    }

    // Check if this owner has Two-Factor Authentication (TOTP) enabled.
    // Pass data.session.access_token explicitly and inspect data.user.factors directly
    // because @supabase/ssr writes new session cookies to pendingCookies (not req.cookies).
    const directVerifiedTotp = data.user.factors?.find(
      (f) => f.factor_type === "totp" && f.status === "verified"
    );
    const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel(
      data.session?.access_token
    );
    const needsMfa =
      Boolean(directVerifiedTotp) ||
      (aalData?.nextLevel === "aal2" && aalData.currentLevel !== "aal2");

    if (needsMfa) {
      let factorId = directVerifiedTotp?.id || "";
      if (!factorId) {
        const { data: factorsData } = await supabase.auth.mfa.listFactors();
        factorId = factorsData?.totp?.find((f) => f.status === "verified")?.id || "";
      }
      if (factorId) {
        const mfaRes = NextResponse.json({
          ok: true,
          mfaRequired: true,
          factorId,
        });
        mfaRes.cookies.delete("sec_login_tracker");
        return applyPendingCookies(mfaRes);
      }
    }

    const okRes = NextResponse.json({ ok: true, mfaRequired: false });
    okRes.cookies.delete("sec_login_tracker");
    return applyPendingCookies(okRes);
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to reach the authentication server. Please try again." },
      { status: 502 }
    );
  }
}
