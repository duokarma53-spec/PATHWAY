'use server'

import { headers } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { resolveAuthOrigin } from '@/lib/auth/site-url'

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
    const origin = resolveAuthOrigin({
      forwardedHost: headerList.get('x-forwarded-host'),
      host: headerList.get('host'),
      forwardedProto: headerList.get('x-forwarded-proto'),
    })

    const supabase = await createClient()
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/reset-password`,
    })

    if (error) {
      const msg = error.message.toLowerCase()
      if (msg.includes('rate limit') || msg.includes('too many') || msg.includes('seconds')) {
        return {
          ok: false,
          error: 'Too many reset requests. Please wait a minute before trying again.',
        }
      }
      console.error('[forgot-password] resetPasswordForEmail failed:', error.message)
    }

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
