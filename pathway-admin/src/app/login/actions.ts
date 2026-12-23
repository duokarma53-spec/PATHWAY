'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'

const ALLOWED_OWNER_ROLES = ['Super Admin', 'Admin']

export async function login(formData: FormData) {
  const email = ((formData.get('email') as string) || '').trim().toLowerCase()
  const password = (formData.get('password') as string) || ''

  if (!email || !password) {
    return redirect('/login?message=Please%20enter%20email%20and%20password')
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
    return redirect(
      `/login?message=Security%20cooldown%20active.%20Please%20wait%20${minutesRemaining}%20minute(s)%20before%20retrying.`
    )
  }

  let authErrorMessage: string | null = null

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
        authErrorMessage =
          'Too many failed attempts. Security cooldown engaged for 10 minutes.'
      } else {
        authErrorMessage = error?.message || 'Invalid email or password'
      }
    } else {
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .or(`auth_user_id.eq.${data.user.id},id.eq.${data.user.id}`)
        .maybeSingle()

      if (!profile || !ALLOWED_OWNER_ROLES.includes(profile.role)) {
        await supabase.auth.signOut()
        authErrorMessage = 'Access restricted to authorized owners.'
      } else {
        cookieStore.delete('sec_login_tracker')
      }
    }
  } catch {
    authErrorMessage = 'Unable to connect to authentication service.'
  }

  if (authErrorMessage) {
    return redirect(`/login?message=${encodeURIComponent(authErrorMessage)}`)
  }

  revalidatePath('/', 'layout')
  redirect('/')
}
