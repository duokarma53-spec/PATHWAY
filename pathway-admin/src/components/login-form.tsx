"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { PasswordField } from "@/components/auth/password-field";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryError = searchParams.get("message");
  const resetStatus = searchParams.get("reset");

  const [errorMessage, setErrorMessage] = React.useState<string | null>(queryError);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (queryError) {
      setErrorMessage(queryError);
    }
  }, [queryError]);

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

      const result = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !result.ok) {
        setErrorMessage(result.error || "Unable to sign in. Please check your details.");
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

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {resetStatus === "success" && !errorMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 p-3 rounded-[8px] border border-emerald-500/30 bg-emerald-500/10 text-[13px] text-emerald-300 leading-snug"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>Password updated. Log in with your new password.</span>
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

      {/* 3. Email address */}
      <div className="space-y-1.5">
        <label
          htmlFor="email"
          className="block text-[13px] font-medium text-[#D1D1D6] leading-tight"
        >
          Email address
        </label>
        <input
          id="email"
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

      {/* 4. Password + eye/eye-off toggle + Caps Lock warning */}
      <PasswordField
        id="password"
        name="password"
        label="Password"
        autoComplete="current-password"
        placeholder="Enter password"
        disabled={isSubmitting}
        required
      />

      {/* 5. Forgot password? */}
      <div className="pt-0.5 pb-1">
        <Link
          href="/forgot-password"
          className="text-[13px] font-medium text-[#D1D1D6] hover:text-white underline-offset-4 hover:underline transition-colors inline-block"
        >
          Forgot password?
        </Link>
      </div>

      {/* 6. Orange gradient Log in button */}
      <button
        type="submit"
        disabled={isSubmitting}
        className="auth-submit-btn"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Signing in…</span>
          </>
        ) : (
          <span>Log in</span>
        )}
      </button>
    </form>
  );
}
