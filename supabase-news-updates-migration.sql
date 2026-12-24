-- ==============================================================================
-- PATHWAY EDUCATION UPDATES MIGRATION (IDEMPOTENT)
-- Creates news_updates + news_sync_status tables, indexes, and strict RLS
-- ==============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.news_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  headline TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN (
      'JEE Main',
      'JEE Advanced',
      'NEET UG',
      'CUET UG / PG',
      'UGC NET',
      'IELTS',
      'Study Abroad',
      'University Admissions',
      'Scholarships',
      'Important Education Notifications'
    )
  ),
  published_at TIMESTAMPTZ NOT NULL,
  source_name TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'publisher' CHECK (
    source_type IN ('official', 'publisher', 'manual', 'third_party')
  ),
  article_url TEXT NOT NULL,
  url_hash TEXT NOT NULL UNIQUE,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    verification_status IN ('pending', 'approved', 'rejected')
  ),
  is_featured BOOLEAN NOT NULL DEFAULT false,
  expires_at TIMESTAMPTZ,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_news_updates_public_feed
  ON public.news_updates (verification_status, is_featured DESC, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_news_updates_category_date
  ON public.news_updates (category, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_news_updates_expires_at
  ON public.news_updates (expires_at);

CREATE TABLE IF NOT EXISTS public.news_sync_status (
  id TEXT PRIMARY KEY DEFAULT 'global',
  last_synced_at TIMESTAMPTZ,
  last_success_at TIMESTAMPTZ,
  last_status TEXT NOT NULL DEFAULT 'idle' CHECK (
    last_status IN ('idle', 'ok', 'partial', 'error')
  ),
  articles_fetched INTEGER NOT NULL DEFAULT 0,
  articles_inserted INTEGER NOT NULL DEFAULT 0,
  articles_expired INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.news_sync_status (id, last_status)
VALUES ('global', 'idle')
ON CONFLICT (id) DO NOTHING;

-- Updated_at trigger
CREATE OR REPLACE FUNCTION public.touch_news_updates_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_touch_news_updates_updated_at ON public.news_updates;
CREATE TRIGGER trg_touch_news_updates_updated_at
  BEFORE UPDATE ON public.news_updates
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_news_updates_updated_at();

-- Enable RLS
ALTER TABLE public.news_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news_sync_status ENABLE ROW LEVEL SECURITY;

-- Public Website (anon & authenticated):
-- Read ONLY approved, non-expired updates. Never expose pending or rejected items.
DROP POLICY IF EXISTS "Public can read approved active news_updates" ON public.news_updates;
CREATE POLICY "Public can read approved active news_updates"
  ON public.news_updates FOR SELECT
  TO anon, authenticated
  USING (
    verification_status = 'approved'
    AND (expires_at IS NULL OR expires_at > NOW())
  );

-- Public Website can read genuine sync timestamp (no secrets)
DROP POLICY IF EXISTS "Public can read news_sync_status" ON public.news_sync_status;
CREATE POLICY "Public can read news_sync_status"
  ON public.news_sync_status FOR SELECT
  TO anon, authenticated
  USING (true);

-- CRM Owners: full moderation and sync control
DROP POLICY IF EXISTS "Owners full access news_updates" ON public.news_updates;
CREATE POLICY "Owners full access news_updates"
  ON public.news_updates FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access news_sync_status" ON public.news_sync_status;
CREATE POLICY "Owners full access news_sync_status"
  ON public.news_sync_status FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

COMMIT;
