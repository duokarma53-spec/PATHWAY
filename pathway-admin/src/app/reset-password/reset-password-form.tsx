"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, Loader2 } from "lucide-react";
import { PasswordField } from "@/components/auth/password-field";
import { createClient } from "@/lib/supabase/client";
import { updateOwnerPassword } from "./actions";

export function ResetPasswordForm({
  initialHasSession,
}: {
  initialHasSession: boolean;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const linkError = searchParams.get("error");

  const [hasSession, setHasSession] = React.useState(initialHasSession);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(
    linkError ? "This password reset link is invalid or has expired." : null
  );
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Support hash-fragment recovery tokens if Supabase opens in implicit mode
  React.useEffect(() => {
    if (initialHasSession) return;
    try {
      const supabase = createClient();
      const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
        if ((event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") && session?.user) {
          setHasSession(true);
          setErrorMessage(null);
        }
      });
      return () => {
        listener.subscription.unsubscribe();
      };
    } catch {
      return undefined;
    }
  }, [initialHasSession]);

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
    setIsSubmitting(true);

    try {
      const result = await updateOwnerPassword(formData);
      if (!result.ok) {
        setErrorMessage(result.error);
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
