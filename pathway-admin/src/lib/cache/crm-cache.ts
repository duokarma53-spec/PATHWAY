"use client"

import type { User } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/client"

interface CacheEntry<T> {
  data: T
  updatedAt: number
  userId: string
}

const store = new Map<string, CacheEntry<unknown>>()
let activeUserId: string | null = null
let cachedUser: User | null = null
let cachedUserAt = 0
let inflightUserPromise: Promise<User | null> | null = null
let authListenerBound = false

const USER_CACHE_TTL_MS = 60_000
export const DEFAULT_CACHE_STALE_MS = 30_000

function ensureAuthSubscription() {
  if (authListenerBound || typeof window === "undefined") return
  authListenerBound = true
  try {
    const supabase = createClient()
    supabase.auth.onAuthStateChange((event, session) => {
      const nextUid = session?.user?.id ?? null
      if (event === "SIGNED_OUT" || (activeUserId && nextUid !== activeUserId)) {
        store.clear()
        cachedUser = null
        cachedUserAt = 0
        inflightUserPromise = null
      }
      activeUserId = nextUid
      if (session?.user) {
        cachedUser = session.user
        cachedUserAt = Date.now()
      }
    })
  } catch {
    // Non-fatal in non-browser/test environments
  }
}

/**
 * Deduplicated client-side Supabase user lookup.
 * Caches user identity in memory (never across different users) so shell & pages
 * don't fire redundant /auth/v1/user network roundtrips on every mount.
 */
export async function getCachedAuthUser(force = false): Promise<User | null> {
  ensureAuthSubscription()
  if (!force && cachedUser && Date.now() - cachedUserAt < USER_CACHE_TTL_MS) {
    return cachedUser
  }
  if (!force && inflightUserPromise) {
    return inflightUserPromise
  }

  inflightUserPromise = (async () => {
    try {
      const supabase = createClient()
      const { data } = await supabase.auth.getUser()
      const user = data?.user ?? null
      const uid = user?.id ?? null
      if (activeUserId && uid !== activeUserId) {
        store.clear()
      }
      activeUserId = uid
      cachedUser = user
      cachedUserAt = Date.now()
      return user
    } finally {
      inflightUserPromise = null
    }
  })()

  return inflightUserPromise
}

export function getActiveCacheUserId(): string {
  return activeUserId || "anon"
}

export function getCachedQuery<T>(key: string, maxAgeMs = 5 * 60_000): { data: T; isStale: boolean } | null {
  ensureAuthSubscription()
  if (!activeUserId) return null
  const entry = store.get(`${activeUserId}:${key}`)
  if (!entry || entry.userId !== activeUserId) return null
  const age = Date.now() - entry.updatedAt
  if (age > maxAgeMs) return null
  return {
    data: entry.data as T,
    isStale: age > DEFAULT_CACHE_STALE_MS,
  }
}

export function setCachedQuery<T>(key: string, data: T, userId?: string | null): void {
  ensureAuthSubscription()
  const uid = userId || activeUserId
  if (!uid) return
  if (activeUserId && uid !== activeUserId) {
    store.clear()
  }
  activeUserId = uid
  store.set(`${uid}:${key}`, {
    data,
    updatedAt: Date.now(),
    userId: uid,
  })
}

export function invalidateCachePrefix(prefix: string): void {
  for (const fullKey of Array.from(store.keys())) {
    const rawKey = fullKey.includes(":") ? fullKey.slice(fullKey.indexOf(":") + 1) : fullKey
    if (rawKey.startsWith(prefix)) {
      store.delete(fullKey)
    }
  }
}

export function clearAllCrmCache(): void {
  store.clear()
  cachedUser = null
  cachedUserAt = 0
  inflightUserPromise = null
}
