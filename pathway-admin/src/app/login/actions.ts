'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'

const ALLOWED_OWNER_ROLES = ['Super Admin', 'Admin']

export type LoginResult =
  | { ok: true }
  | { ok: false; error: string }

export async function loginOwner(formData: FormData): Promise<LoginResult> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return {
      ok: false,
      error: 'Server configuration error: missing Supabase credentials.',
    }
  }

  const email = ((formData.get('email') as string) || '').trim().toLowerCase()
  const password = (formData.get('password') as string) || ''

  if (!email || !password) {
    return {
      ok: false,
      error: 'Please enter both your email address and password.',
    }
  }

  const cookieStore = await cookies()
  const trackerCookie = cookieStore.get('sec_login_tracker')?.value
  let failData: { count: number; lockUntil?: number } = { count: 0 }

  if (trackerCookie) {
    try {
      failData = JSON.parse(trackerCookie)
    } catch {}
  }

  if (failData.lockUntil && Date.now() < failData.lockUntil) {
    const minutesRemaining = Math.max(1, Math.ceil((failData.lockUntil - Date.now()) / 60000))
    return {
      ok: false,
      error: `Too many failed attempts. Wait ${minutesRemaining} minute(s) before retrying.`,
    }
  }

  try {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error || !data.user) {
      const newCount = (failData.count || 0) + 1
      const lockUntil = newCount >= 5 ? Date.now() + 10 * 60 * 1000 : undefined

      cookieStore.set('sec_login_tracker', JSON.stringify({ count: newCount, lockUntil }), {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 900,
        sameSite: 'lax',
      })

      if (lockUntil) {
        return {
          ok: false,
          error: 'Too many failed attempts. Wait 10 minutes before retrying.',
        }
      }

      const raw = (error?.message || '').toLowerCase()
      if (raw.includes('invalid login credentials') || raw.includes('invalid')) {
        return {
          ok: false,
          error: 'Incorrect email address or password.',
        }
      }

      return {
        ok: false,
        error: error?.message || 'Unable to sign in. Please check your details.',
      }
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .or(`auth_user_id.eq.${data.user.id},id.eq.${data.user.id}`)
      .maybeSingle()

    if (profileError) {
      await supabase.auth.signOut()
      return {
        ok: false,
        error: 'Server error while verifying owner account.',
      }
    }

    if (!profile || !ALLOWED_OWNER_ROLES.includes(profile.role)) {
      await supabase.auth.signOut()
      return {
        ok: false,
        error: 'Access is restricted to authorized owners.',
      }
    }

    cookieStore.delete('sec_login_tracker')
    revalidatePath('/', 'layout')
    return { ok: true }
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the authentication server. Please try again.',
    }
  }
}
