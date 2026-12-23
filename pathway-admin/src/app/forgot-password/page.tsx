"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { sendPasswordResetEmail } from "./actions";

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
    setIsSubmitting(true);

    try {
      const result = await sendPasswordResetEmail(formData);
      if (result.ok) {
        setStatusMessage(result.message);
      } else {
        setErrorMessage(result.error);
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
            className="block text-[13px] font-medium text-[#D1D1D6] leading-tight"
          >
            Email address
          </label>
          <input
            id="reset-email"
            name="email"
            type="email"
            required
            autoFocus
            autoComplete="email"
            defaultValue=""
            disabled={isSubmitting}
            placeholder="you@pathwayeducation.com"
            className="auth-input px-3.5"
          />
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
