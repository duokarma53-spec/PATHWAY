import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveAuthOrigin } from '@/lib/auth/site-url'

const NEUTRAL_CONFIRMATION =
  'If an account exists for that email address, a password reset link has been sent.'

export async function POST(request: NextRequest) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json(
      { ok: false, error: 'Server configuration error: missing authentication credentials.' },
      { status: 500 }
    )
  }

  let body: { email?: unknown }
  try {
    body = (await request.json()) as { email?: unknown }
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Please enter a valid email address.' },
      { status: 400 }
    )
  }

  const email = String(body.email || '').trim().toLowerCase()
  if (!email || !email.includes('@')) {
    return NextResponse.json(
      { ok: false, error: 'Please enter a valid email address.' },
      { status: 400 }
    )
  }

  try {
    const origin = resolveAuthOrigin({
      forwardedHost: request.headers.get('x-forwarded-host'),
      host: request.headers.get('host'),
      forwardedProto: request.headers.get('x-forwarded-proto'),
      requestOrigin: request.nextUrl.origin,
    })

    const supabase = await createClient()
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/reset-password`,
    })

    if (error) {
      const msg = error.message.toLowerCase()
      if (msg.includes('rate limit') || msg.includes('too many') || msg.includes('seconds')) {
        return NextResponse.json(
          { ok: false, error: 'Too many reset requests. Please wait a minute before trying again.' },
          { status: 429 }
        )
      }
      console.error('[api/auth/forgot-password] resetPasswordForEmail failed:', error.message)
    }

    return NextResponse.json({
      ok: true,
      message: NEUTRAL_CONFIRMATION,
    })
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Unable to reach the authentication server. Please try again.' },
      { status: 502 }
    )
  }
}
