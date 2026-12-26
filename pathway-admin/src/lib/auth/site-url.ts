const PRODUCTION_CRM_URL = 'https://pathway-rcpx.vercel.app'

export function isLocalHost(host: string): boolean {
  const normalized = host.trim().toLowerCase()
  return (
    normalized.startsWith('localhost') ||
    normalized.startsWith('127.0.0.1') ||
    normalized.startsWith('[::1]')
  )
}

function normalizeOrigin(raw: string | undefined | null): string | null {
  if (!raw) return null
  try {
    const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
    const parsed = new URL(withProtocol)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    return parsed.origin
  } catch {
    return null
  }
}

/**
 * Resolves the canonical public origin for Supabase Auth redirects.
 *
 * - In production, never returns localhost/127.0.0.1.
 *   Prefers NEXT_PUBLIC_SITE_URL / NEXT_PUBLIC_APP_URL, then a non-local request host,
 *   then VERCEL_PROJECT_PRODUCTION_URL, falling back to https://pathway-rcpx.vercel.app.
 * - In local development, supports http://localhost:<port> / http://127.0.0.1:<port>.
 */
export function resolveAuthOrigin(options?: {
  forwardedHost?: string | null
  host?: string | null
  forwardedProto?: string | null
  requestOrigin?: string | null
}): string {
  const isProd =
    process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production'

  const configured =
    normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL) ||
    normalizeOrigin(process.env.NEXT_PUBLIC_APP_URL)

  if (configured) {
    const configuredHost = new URL(configured).host
    if (!isProd || !isLocalHost(configuredHost)) {
      return configured
    }
  }

  const rawHost = options?.forwardedHost || options?.host || ''
  const host = rawHost.split(',')[0]?.trim()
  if (host) {
    const local = isLocalHost(host)
    if (!isProd || !local) {
      const rawProto = options?.forwardedProto?.split(',')[0]?.trim()
      const proto =
        rawProto === 'http' || rawProto === 'https'
          ? rawProto
          : local
            ? 'http'
            : 'https'
      const candidate = normalizeOrigin(`${proto}://${host}`)
      if (candidate) return candidate
    }
  }

  if (options?.requestOrigin) {
    const candidate = normalizeOrigin(options.requestOrigin)
    if (candidate && (!isProd || !isLocalHost(new URL(candidate).host))) {
      return candidate
    }
  }

  const vercelProd = normalizeOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL)
  if (vercelProd && (!isProd || !isLocalHost(new URL(vercelProd).host))) {
    return vercelProd
  }

  return isProd ? PRODUCTION_CRM_URL : 'http://localhost:3000'
}
