import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata = {
  title: "Set new password | Pathway Education CRM",
  description: "Set a new password for your Pathway owner account.",
};

export default async function ResetPasswordPage() {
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
