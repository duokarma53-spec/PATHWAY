import { NextResponse, type NextRequest } from 'next/server'
import { type EmailOtpType } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { resolveAuthOrigin } from '@/lib/auth/site-url'

function buildSafeNext(rawNext: string | null): string {
  if (!rawNext || !rawNext.startsWith('/') || rawNext.startsWith('//')) {
    return '/'
  }
  return rawNext
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const origin = resolveAuthOrigin({
    forwardedHost: request.headers.get('x-forwarded-host'),
    host: request.headers.get('host'),
    forwardedProto: request.headers.get('x-forwarded-proto'),
    requestOrigin: request.nextUrl.origin,
  })

  const code = searchParams.get('code')
  const tokenHash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const callbackError = searchParams.get('error')
  const callbackErrorCode = searchParams.get('error_code')
  const safeNext = buildSafeNext(searchParams.get('next'))

  if (callbackError || callbackErrorCode) {
    const params = new URLSearchParams()
    params.set('error', callbackError || 'expired')
    if (callbackErrorCode) params.set('error_code', callbackErrorCode)
    return NextResponse.redirect(`${origin}/reset-password?${params.toString()}`)
  }

  try {
    const supabase = await createClient()

    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code)
      if (!error) {
        return NextResponse.redirect(`${origin}${safeNext}`)
      }
      console.error('[auth/callback] exchangeCodeForSession failed:', error.message)
      return NextResponse.redirect(`${origin}/reset-password?error=expired&error_code=exchange_failed`)
    }

    if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({
        type,
        token_hash: tokenHash,
      })
      if (!error) {
        const target = type === 'recovery' ? '/reset-password' : safeNext
        return NextResponse.redirect(`${origin}${target}`)
      }
      console.error('[auth/callback] verifyOtp failed:', error.message)
      return NextResponse.redirect(`${origin}/reset-password?error=expired&error_code=otp_expired`)
    }
  } catch {
    return NextResponse.redirect(`${origin}/reset-password?error=expired&error_code=callback_error`)
  }

  return NextResponse.redirect(`${origin}/reset-password?error=expired&error_code=invalid_link`)
}
