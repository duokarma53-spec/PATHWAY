"use server";

import { createClient } from "@/lib/supabase/server";

const ALLOWED_OWNER_ROLES = ["Super Admin", "Admin"];

export async function verifyOwnerPassword(password: string): Promise<{
  ok: boolean;
  error?: string;
}> {
  if (!password || typeof password !== "string" || password.trim().length === 0) {
    return { ok: false, error: "Please enter your account password." };
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user || !user.email) {
    return { ok: false, error: "Your session has expired. Please sign in again." };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .or(`auth_user_id.eq.${user.id},id.eq.${user.id}`)
    .maybeSingle();

  if (profileError || !profile || !ALLOWED_OWNER_ROLES.includes(profile.role)) {
    return { ok: false, error: "Owner clearance is required to access security settings." };
  }

  const { data: verified, error: verifyError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password,
  });

  if (verifyError || !verified.user || verified.user.id !== user.id) {
    return { ok: false, error: "Incorrect password. Please verify your Supabase account credentials." };
  }

  return { ok: true };
}
