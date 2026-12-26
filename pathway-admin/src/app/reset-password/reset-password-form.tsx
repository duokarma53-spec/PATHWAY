"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import { PasswordField } from "@/components/auth/password-field";
import { createClient } from "@/lib/supabase/client";

function formatRecoveryError(
  error: string | null,
  errorCode: string | null,
  errorDescription?: string | null
): string | null {
  if (!error && !errorCode) return null;

  const code = (errorCode || "").toLowerCase();
  const err = (error || "").toLowerCase();
  const desc = (errorDescription || "").toLowerCase();

  if (code === "otp_expired" || desc.includes("expired")) {
    return "This password reset link has expired. Please request a new reset link.";
  }
  if (code === "exchange_failed") {
    return "This reset link could not be verified in this browser. Please open the link in the same browser you requested it from, or request a new reset link.";
  }
  if (code === "invalid_link" || err === "access_denied") {
    return "This password reset link is invalid or has already been used. Please request a new one.";
  }
  return "This password reset link is invalid or has expired. Please request a new one.";
}

export function ResetPasswordForm({
  initialHasSession,
}: {
  initialHasSession: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const linkError = searchParams.get("error");
  const linkErrorCode = searchParams.get("error_code");
  const linkErrorDescription = searchParams.get("error_description");

  const [hasSession, setHasSession] = React.useState(initialHasSession);
  const [checkingHash, setCheckingHash] = React.useState(!initialHasSession);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(() =>
    formatRecoveryError(linkError, linkErrorCode, linkErrorDescription)
  );
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Support implicit hash-fragment recovery tokens (#access_token=...&type=recovery)
  // and hash-fragment errors (#error=access_denied&error_code=otp_expired)
  React.useEffect(() => {
    if (initialHasSession) {
      setCheckingHash(false);
      return;
    }

    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    try {
      const supabase = createClient();
      const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
        if (cancelled) return;
        if ((event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") && session?.user) {
          setHasSession(true);
          setErrorMessage(null);
          setCheckingHash(false);
        }
      });
      unsubscribe = () => listener.subscription.unsubscribe();

      const rawHash = typeof window !== "undefined" ? window.location.hash : "";
      if (rawHash && rawHash.length > 1) {
        const hashParams = new URLSearchParams(rawHash.slice(1));
        const hashError = hashParams.get("error");
        const hashErrorCode = hashParams.get("error_code");
        const hashErrorDescription = hashParams.get("error_description");
        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");

        if (hashError || hashErrorCode) {
          setErrorMessage(
            formatRecoveryError(hashError, hashErrorCode, hashErrorDescription)
          );
          setCheckingHash(false);
          window.history.replaceState(null, "", window.location.pathname + window.location.search);
        } else if (accessToken && refreshToken) {
          supabase.auth
            .setSession({ access_token: accessToken, refresh_token: refreshToken })
            .then(({ data, error }) => {
              if (cancelled) return;
              if (error || !data.session?.user) {
                setErrorMessage(
                  "This password reset link is invalid or has expired. Please request a new one."
                );
              } else {
                setHasSession(true);
                setErrorMessage(null);
              }
              setCheckingHash(false);
              window.history.replaceState(null, "", window.location.pathname);
            })
            .catch(() => {
              if (cancelled) return;
              setErrorMessage(
                "Unable to verify your reset link right now. Please try again."
              );
              setCheckingHash(false);
            });
        } else {
          setCheckingHash(false);
        }
      } else {
        setCheckingHash(false);
      }
    } catch {
      if (!cancelled) setCheckingHash(false);
    }

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [initialHasSession]);

  if (checkingHash) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-8 text-[13px] text-white/80">
        <Loader2 className="h-5 w-5 animate-spin text-white" aria-hidden="true" />
        <span>Verifying reset link…</span>
      </div>
    );
  }

  if (!hasSession) {
    return (
      <div className="space-y-4">
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3 rounded-[8px] border border-red-500/35 bg-red-500/10 text-[13px] text-red-300 leading-snug"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {errorMessage || "Your password reset link is invalid or has expired."}
          </span>
        </div>

        <Link href="/forgot-password" className="auth-submit-btn">
          Request a new reset link
        </Link>

        <div className="pt-1 text-center">
          <Link
            href="/login"
            className="text-[13px] font-medium text-[#D1D1D6] hover:text-white underline-offset-4 hover:underline transition-colors inline-block"
          >
            Back to log in
          </Link>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setErrorMessage("No internet connection. Please check your network and try again.");
      return;
    }

    const formData = new FormData(e.currentTarget);
    const password = String(formData.get("password") || "");
    const confirmPassword = String(formData.get("confirmPassword") || "");
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, confirmPassword }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        setErrorMessage("A newer version was deployed. Refreshing the page...");
        window.location.reload();
        return;
      }

      const result = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !result.ok) {
        setErrorMessage(result.error || "Unable to update password. Please try again.");
        setIsSubmitting(false);
        return;
      }

      router.replace("/login?reset=success");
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

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-3 rounded-[8px] border border-red-500/35 bg-red-500/10 text-[13px] text-red-300 leading-snug"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      <PasswordField
        id="new-password"
        name="password"
        label="New password"
        autoComplete="new-password"
        placeholder="Minimum 8 characters"
        disabled={isSubmitting}
        required
        minLength={8}
      />

      <PasswordField
        id="confirm-password"
        name="confirmPassword"
        label="Confirm new password"
        autoComplete="new-password"
        placeholder="Re-enter new password"
        disabled={isSubmitting}
        required
        minLength={8}
      />

      <button
        type="submit"
        disabled={isSubmitting}
        className="auth-submit-btn"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Updating password…</span>
          </>
        ) : (
          <span>Update password</span>
        )}
      </button>

      <div className="pt-1 text-center">
        <Link
          href="/login"
          className="text-[13px] font-medium text-[#D1D1D6] hover:text-white underline-offset-4 hover:underline transition-colors inline-block"
        >
          Back to log in
        </Link>
      </div>
    </form>
  );
}
