import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const ALLOWED_OWNER_ROLES = ['Super Admin', 'Admin']

export async function updateSession(request: NextRequest) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  // Fail closed if environment variables are missing
  if (!supabaseUrl || !supabaseAnonKey) {
    return new NextResponse('Server configuration error: missing Supabase credentials', {
      status: 500,
    })
  }

  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        supabaseResponse = NextResponse.next({
          request,
        })
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        )
      },
    },
  })

  const { pathname } = request.nextUrl
  const isLoginPage = pathname === '/login'
  const isPublicAuthPage =
    isLoginPage ||
    pathname === '/forgot-password' ||
    pathname === '/auth/callback'
  const isResetPasswordPage = pathname === '/reset-password'
  const isApiPath = pathname.startsWith('/api')
  const isStaticAsset =
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname === '/sw.js' ||
    pathname === '/manifest.webmanifest' ||
    Boolean(pathname.match(/\.(svg|png|jpg|jpeg|gif|webp|ico|woff|woff2)$/))

  if (
    isStaticAsset ||
    pathname === '/auth/callback' ||
    pathname === '/api/auth/login' ||
    pathname === '/api/auth/mfa/verify' ||
    pathname === '/api/auth/forgot-password' ||
    pathname === '/api/auth/reset-password'
  ) {
    return supabaseResponse
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    if (isApiPath) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    if (!isPublicAuthPage && !isResetPasswordPage) {
      const loginUrl = request.nextUrl.clone()
      loginUrl.pathname = '/login'
      return NextResponse.redirect(loginUrl)
    }
    return supabaseResponse
  }

  // Verify authenticated user is a registered CRM owner in profiles
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .or(`auth_user_id.eq.${user.id},id.eq.${user.id}`)
    .maybeSingle()

  const isOwner = Boolean(profile && ALLOWED_OWNER_ROLES.includes(profile.role))

  if (!isOwner) {
    if (isApiPath) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    if (!isPublicAuthPage && !isResetPasswordPage) {
      const loginUrl = request.nextUrl.clone()
      loginUrl.pathname = '/login'
      loginUrl.searchParams.set('message', 'Access restricted to authorized owners')
      return NextResponse.redirect(loginUrl)
    }
    return supabaseResponse
  }

  // Enforce Two-Factor Authentication (aal2) when the owner has enrolled an authenticator app
  const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  const needsMfa = aalData?.nextLevel === 'aal2' && aalData.currentLevel !== 'aal2'

  if (needsMfa) {
    if (isApiPath) {
      return NextResponse.json({ error: 'Two-factor verification required' }, { status: 401 })
    }
    if (!isLoginPage && !isResetPasswordPage) {
      const mfaUrl = request.nextUrl.clone()
      mfaUrl.pathname = '/login'
      mfaUrl.searchParams.set('mfa', 'required')
      return NextResponse.redirect(mfaUrl)
    }
    return supabaseResponse
  }

  if (isLoginPage || pathname === '/forgot-password') {
    const dashboardUrl = request.nextUrl.clone()
    dashboardUrl.pathname = '/'
    return NextResponse.redirect(dashboardUrl)
  }

  return supabaseResponse
}
