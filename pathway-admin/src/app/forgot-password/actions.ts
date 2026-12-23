'use server'

import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'

export type ForgotPasswordResult =
  | { ok: true; message: string }
  | { ok: false; error: string }

const NEUTRAL_CONFIRMATION =
  'If an account exists for that email address, a password reset link has been sent.'

export async function sendPasswordResetEmail(formData: FormData): Promise<ForgotPasswordResult> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return {
      ok: false,
      error: 'Server configuration error: missing Supabase credentials.',
    }
  }

  const email = ((formData.get('email') as string) || '').trim().toLowerCase()
  if (!email || !email.includes('@')) {
    return {
      ok: false,
      error: 'Please enter a valid email address.',
    }
  }

  try {
    const headerList = await headers()
    const host = headerList.get('x-forwarded-host') || headerList.get('host') || 'localhost:3000'
    const proto =
      headerList.get('x-forwarded-proto') ||
      (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https')
    const origin = `${proto}://${host}`

    const supabase = await createClient()
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/auth/callback?next=/reset-password`,
    })

    // Always return the same confirmation whether or not the email exists
    return {
      ok: true,
      message: NEUTRAL_CONFIRMATION,
    }
  } catch {
    return {
      ok: false,
      error: 'Unable to reach the authentication server. Please try again.',
    }
  }
}
