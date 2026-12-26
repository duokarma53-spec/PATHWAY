"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2, Mail } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";

export default function ForgotPasswordPage() {
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setErrorMessage("No internet connection. Please check your network and try again.");
      return;
    }

    const formData = new FormData(e.currentTarget);
    const email = String(formData.get("email") || "").trim();
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        setErrorMessage("A newer version was deployed. Refreshing the page...");
        window.location.reload();
        return;
      }

      const result = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (result.ok) {
        setStatusMessage(result.message || "If an account exists for that email address, a password reset link has been sent.");
      } else {
        setErrorMessage(result.error || "Unable to send reset link. Please try again.");
      }
    } catch {
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      setErrorMessage(
        offline
          ? "No internet connection. Please check your network and try again."
          : "Unable to connect to the server. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthShell heading="Reset password">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {statusMessage && (
          <div
            role="status"
            className="flex items-start gap-2.5 p-3 rounded-[8px] border border-emerald-500/30 bg-emerald-500/10 text-[13px] text-emerald-300 leading-snug"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3 rounded-[8px] border border-red-500/35 bg-red-500/10 text-[13px] text-red-300 leading-snug"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="reset-email"
            className="block text-[13px] font-medium text-[#E4E4E7] leading-tight pl-2"
          >
            Email address
          </label>
          <div className="relative">
            <Mail
              className="absolute left-4 top-1/2 -translate-y-1/2 h-[17px] w-[17px] text-white/75 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="reset-email"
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

        <button
          type="submit"
          disabled={isSubmitting}
          className="auth-submit-btn"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Sending reset link…</span>
            </>
          ) : (
            <span>Send reset link</span>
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
    </AuthShell>
  );
}
