'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { createHash } from 'node:crypto'
import { createClient as createServiceClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'

async function logFailedLoginAttempt(email: string, attemptCount: number, reason: string) {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !serviceKey) return
    const admin = createServiceClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const emailHash = createHash('sha256').update(email.toLowerCase()).digest('hex').slice(0, 24)
    await admin.from('security_events').insert([
      {
        event_type: 'failed_login',
        severity: attemptCount >= 5 ? 'high' : 'warn',
        route: '/login',
        bucket_hash: emailHash,
        metadata: { attemptCount, reason },
      },
    ])
  } catch {
    // Non-blocking audit telemetry
  }
}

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

      await logFailedLoginAttempt(email, newCount, 'invalid_credentials')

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
        error: 'Unable to sign in right now. Please verify your email and password and try again.',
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
