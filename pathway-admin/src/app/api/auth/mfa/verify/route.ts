import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

export const dynamic = "force-dynamic";

const ALLOWED_OWNER_ROLES = ["Super Admin", "Admin"];

export async function POST(req: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.json(
      { ok: false, error: "Server configuration error." },
      { status: 500 }
    );
  }

  let body: { factorId?: unknown; code?: unknown };
  try {
    body = (await req.json()) as { factorId?: unknown; code?: unknown };
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const factorId = String(body.factorId || "").trim();
  const code = String(body.code || "").replace(/\s+/g, "");

  if (!/^\d{6}$/.test(code)) {
    return NextResponse.json(
      { ok: false, error: "Enter the 6-digit code from your authenticator app." },
      { status: 400 }
    );
  }

  const trackerCookie = req.cookies.get("sec_mfa_tracker")?.value;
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
        error: `Too many wrong codes. Wait ${minutesRemaining} minute(s) before retrying.`,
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

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { ok: false, error: "Your sign-in session expired. Please enter your email and password again." },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .or(`auth_user_id.eq.${user.id},id.eq.${user.id}`)
      .maybeSingle();

    if (!profile || !ALLOWED_OWNER_ROLES.includes(profile.role)) {
      await supabase.auth.signOut();
      return applyPendingCookies(
        NextResponse.json(
          { ok: false, error: "Access is restricted to authorized owners." },
          { status: 403 }
        )
      );
    }

    let resolvedFactorId = factorId;
    if (!resolvedFactorId) {
      const { data: factorsData } = await supabase.auth.mfa.listFactors();
      resolvedFactorId =
        factorsData?.totp?.find((f) => f.status === "verified")?.id || "";
    }

    if (!resolvedFactorId) {
      return applyPendingCookies(
        NextResponse.json(
          { ok: false, error: "No verified authenticator app found for this account." },
          { status: 400 }
        )
      );
    }

    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
      factorId: resolvedFactorId,
      code,
    });

    if (verifyError) {
      const newCount = (failData.count || 0) + 1;
      const lockUntil = newCount >= 5 ? Date.now() + 5 * 60 * 1000 : undefined;
      const errRes = NextResponse.json(
        {
          ok: false,
          error: lockUntil
            ? "Too many wrong codes. Wait 5 minutes before retrying."
            : "That 6-digit code is incorrect or expired. Please try the current code.",
        },
        { status: lockUntil ? 429 : 401 }
      );
      errRes.cookies.set("sec_mfa_tracker", JSON.stringify({ count: newCount, lockUntil }), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        maxAge: 300,
        sameSite: "lax",
        path: "/",
      });
      return applyPendingCookies(errRes);
    }

    const okRes = NextResponse.json({ ok: true });
    okRes.cookies.delete("sec_mfa_tracker");
    okRes.cookies.delete("sec_login_tracker");
    return applyPendingCookies(okRes);
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to verify code right now. Please try again." },
      { status: 502 }
    );
  }
}
