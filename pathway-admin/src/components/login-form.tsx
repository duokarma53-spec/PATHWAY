"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowRight, CheckCircle2, KeyRound, Loader2, Mail } from "lucide-react";
import { PasswordField } from "@/components/auth/password-field";
import { createClient } from "@/lib/supabase/client";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryError = searchParams.get("message");
  const resetStatus = searchParams.get("reset");
  const mfaParam = searchParams.get("mfa");

  const [errorMessage, setErrorMessage] = React.useState<string | null>(queryError);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Two-factor verification state
  const [mfaStep, setMfaStep] = React.useState(mfaParam === "required");
  const [mfaFactorId, setMfaFactorId] = React.useState<string>("");
  const [mfaCode, setMfaCode] = React.useState("");

  React.useEffect(() => {
    if (queryError) {
      setErrorMessage(queryError);
    }
  }, [queryError]);

  // If redirected to /login?mfa=required, fetch the enrolled verified TOTP factor
  React.useEffect(() => {
    if (mfaParam !== "required") return;
    setMfaStep(true);
    let cancelled = false;
    (async () => {
      try {
        const supabase = createClient();
        const { data } = await supabase.auth.mfa.listFactors();
        const verified = data?.totp?.find((f) => f.status === "verified");
        if (!cancelled && verified) {
          setMfaFactorId(verified.id);
        }
      } catch {
        // Server verify endpoint will also resolve the verified factor from the session
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mfaParam]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setErrorMessage("No internet connection. Please check your network and try again.");
      return;
    }

    const formData = new FormData(e.currentTarget);
    const email = String(formData.get("email") || "");
    const password = String(formData.get("password") || "");
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        setErrorMessage("A newer version was deployed. Refreshing the page...");
        window.location.reload();
        return;
      }

      const result = (await res.json()) as {
        ok?: boolean;
        mfaRequired?: boolean;
        factorId?: string;
        error?: string;
      };
      if (!res.ok || !result.ok) {
        setErrorMessage(result.error || "Unable to sign in. Please check your details.");
        setIsSubmitting(false);
        return;
      }

      if (result.mfaRequired) {
        setMfaFactorId(result.factorId || "");
        setMfaCode("");
        setMfaStep(true);
        setIsSubmitting(false);
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      setErrorMessage(
        offline
          ? "No internet connection. Please check your network and try again."
          : "Unable to connect to the server. Please try again."
      );
      setIsSubmitting(false);
    }
  };

  const handleMfaSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanCode = mfaCode.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleanCode)) {
      setErrorMessage("Enter the 6-digit code from your authenticator app.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/mfa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ factorId: mfaFactorId, code: cleanCode }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        setErrorMessage("A newer version was deployed. Refreshing the page...");
        window.location.reload();
        return;
      }

      const result = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !result.ok) {
        setErrorMessage(result.error || "That 6-digit code is incorrect or expired.");
        setIsSubmitting(false);
        return;
      }

      router.replace("/");
      router.refresh();
    } catch {
      setErrorMessage("Unable to connect to the server. Please try again.");
      setIsSubmitting(false);
    }
  };

  const handleCancelMfa = async () => {
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } catch {
      // Ignore sign-out error
    } finally {
      setMfaStep(false);
      setMfaFactorId("");
      setMfaCode("");
      setIsSubmitting(false);
      router.replace("/login");
    }
  };

  if (mfaStep) {
    return (
      <form onSubmit={handleMfaSubmit} className="space-y-4" noValidate>
        <p className="text-[13px] text-white/85 text-center leading-snug">
          Enter the 6-digit code from your authenticator app to finish signing in.
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3 rounded-[12px] border border-red-400/40 bg-red-950/60 text-[13px] text-red-200 leading-snug"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div>
          <label htmlFor="mfa-code" className="sr-only">
            6-digit verification code
          </label>
          <div className="relative">
            <KeyRound
              className="absolute left-4 top-1/2 -translate-y-1/2 h-[17px] w-[17px] text-white/75 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="mfa-code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              maxLength={6}
              disabled={isSubmitting}
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              className="auth-input auth-input-with-icon tracking-[0.28em] text-center font-semibold"
            />
          </div>
        </div>

        <button type="submit" disabled={isSubmitting} className="auth-submit-btn">
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Verifying…</span>
            </>
          ) : (
            <>
              <span>Verify &amp; Sign In</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </button>

        <div className="text-center pt-1">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleCancelMfa}
            className="text-[12.5px] font-medium text-white/75 hover:text-white underline-offset-4 hover:underline transition-colors cursor-pointer"
          >
            Use a different account
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {resetStatus === "success" && !errorMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 p-3 rounded-[12px] border border-emerald-400/35 bg-emerald-950/60 text-[13px] text-emerald-200 leading-snug"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>Password updated. Sign in with your new password.</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3 rounded-[12px] border border-red-400/40 bg-red-950/60 text-[13px] text-red-200 leading-snug"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div>
        <label htmlFor="email" className="sr-only">
          Email address
        </label>
        <div className="relative">
          <Mail
            className="absolute left-4 top-1/2 -translate-y-1/2 h-[17px] w-[17px] text-white/75 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="email"
            name="email"
            type="email"
            required
            autoFocus
            autoComplete="email"
            defaultValue=""
            disabled={isSubmitting}
            placeholder="Enter your email address"
            className="auth-input auth-input-with-icon"
          />
        </div>
      </div>

      <PasswordField
        id="password"
        name="password"
        label="Password"
        srOnlyLabel
        autoComplete="current-password"
        placeholder="Enter your password"
        disabled={isSubmitting}
        required
      />

      <button type="submit" disabled={isSubmitting} className="auth-submit-btn">
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Signing in…</span>
          </>
        ) : (
          <>
            <span>Sign In</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </button>
    </form>
  );
}
