import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "./reset-password-form";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Set new password | Pathway Education CRM",
  description: "Set a new password for your Pathway owner account.",
};

type SearchParams = Promise<{
  code?: string | string[];
  token_hash?: string | string[];
  type?: string | string[];
  error?: string | string[];
  error_code?: string | string[];
}>;

function firstParam(val: string | string[] | undefined): string | null {
  if (!val) return null;
  return Array.isArray(val) ? val[0] || null : val;
}

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const code = firstParam(params.code);
  const tokenHash = firstParam(params.token_hash);
  const type = firstParam(params.type);

  // Route Handlers can persist Supabase auth cookies reliably on the response;
  // Server Components cannot write cookies directly. Forward PKCE/OTP params through /auth/callback.
  if (code) {
    const qs = new URLSearchParams({ code, next: "/reset-password" });
    redirect(`/auth/callback?${qs.toString()}`);
  }
  if (tokenHash && type) {
    const qs = new URLSearchParams({
      token_hash: tokenHash,
      type,
      next: "/reset-password",
    });
    redirect(`/auth/callback?${qs.toString()}`);
  }

  let hasSession = false;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    hasSession = Boolean(user);
  } catch {
    hasSession = false;
  }

  return (
    <AuthShell heading="Set new password">
      <Suspense fallback={<div className="h-[220px]" aria-hidden="true" />}>
        <ResetPasswordForm initialHasSession={hasSession} />
      </Suspense>
    </AuthShell>
  );
}
