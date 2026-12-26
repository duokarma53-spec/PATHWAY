'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

const ALLOWED_OWNER_ROLES = ['Super Admin', 'Admin']

export type ResetPasswordResult =
  | { ok: true }
  | { ok: false; error: string }

export async function updateOwnerPassword(formData: FormData): Promise<ResetPasswordResult> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return {
      ok: false,
      error: 'Server configuration error: missing Supabase credentials.',
    }
  }

  const password = (formData.get('password') as string) || ''
  const confirmPassword = (formData.get('confirmPassword') as string) || ''

  if (password.length < 8) {
    return {
      ok: false,
      error: 'Password must be at least 8 characters long.',
    }
  }

  if (password !== confirmPassword) {
    return {
      ok: false,
      error: 'Passwords do not match.',
    }
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return {
        ok: false,
        error: 'Your reset link has expired or is invalid. Please request a new one.',
      }
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .or(`auth_user_id.eq.${user.id},id.eq.${user.id}`)
      .maybeSingle()

    if (profileError || !profile || !ALLOWED_OWNER_ROLES.includes(profile.role)) {
      await supabase.auth.signOut()
      return {
        ok: false,
        error: 'Access is restricted to authorized owners.',
      }
    }

    const { error: updateError } = await supabase.auth.updateUser({ password })
    if (updateError) {
      const msg = updateError.message.toLowerCase()
      if (msg.includes('different from the old') || msg.includes('same password')) {
        return {
          ok: false,
          error: 'Please choose a new password that is different from your current password.',
        }
      }
      if (msg.includes('weak') || msg.includes('short')) {
        return {
          ok: false,
          error: 'Password is too weak. Use at least 8 characters with a mix of letters and numbers.',
        }
      }
      return {
        ok: false,
        error: 'Unable to update password right now. Please request a new reset link and try again.',
      }
    }

    await supabase.auth.signOut()
    revalidatePath('/', 'layout')
    return { ok: true }
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the authentication server. Please try again.',
    }
  }
}
