import { revalidatePath } from 'next/cache'
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

const ALLOWED_OWNER_ROLES = ['Super Admin', 'Admin']

export async function POST(request: NextRequest) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.json(
      { ok: false, error: 'Server configuration error: missing authentication credentials.' },
      { status: 500 }
    )
  }

  let body: { password?: unknown; confirmPassword?: unknown }
  try {
    body = (await request.json()) as { password?: unknown; confirmPassword?: unknown }
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Invalid request payload.' },
      { status: 400 }
    )
  }

  const password = String(body.password || '')
  const confirmPassword = String(body.confirmPassword || '')

  if (password.length < 8) {
    return NextResponse.json(
      { ok: false, error: 'Password must be at least 8 characters long.' },
      { status: 400 }
    )
  }

  if (password !== confirmPassword) {
    return NextResponse.json(
      { ok: false, error: 'Passwords do not match.' },
      { status: 400 }
    )
  }

  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { ok: false, error: 'Your reset link has expired or is invalid. Please request a new one.' },
        { status: 401 }
      )
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .or(`auth_user_id.eq.${user.id},id.eq.${user.id}`)
      .maybeSingle()

    if (profileError || !profile || !ALLOWED_OWNER_ROLES.includes(profile.role)) {
      await supabase.auth.signOut()
      return NextResponse.json(
        { ok: false, error: 'Access is restricted to authorized owners.' },
        { status: 403 }
      )
    }

    const { error: updateError } = await supabase.auth.updateUser({ password })
    if (updateError) {
      const msg = updateError.message.toLowerCase()
      if (msg.includes('different from the old') || msg.includes('same password')) {
        return NextResponse.json(
          { ok: false, error: 'Please choose a new password that is different from your current password.' },
          { status: 400 }
        )
      }
      if (msg.includes('weak') || msg.includes('short')) {
        return NextResponse.json(
          { ok: false, error: 'Password is too weak. Use at least 8 characters with a mix of letters and numbers.' },
          { status: 400 }
        )
      }
      return NextResponse.json(
        { ok: false, error: 'Unable to update password right now. Please request a new reset link and try again.' },
        { status: 400 }
      )
    }

    await supabase.auth.signOut()
    revalidatePath('/', 'layout')
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Unable to reach the authentication server. Please try again.' },
      { status: 502 }
    )
  }
}
