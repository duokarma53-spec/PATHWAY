-- ==============================================================================
-- PATHWAY BLOG SYSTEM MIGRATION (IDEMPOTENT)
-- Reconstructs public.blog_categories & public.blog_posts matching:
--   - Historical schema (376778f5:pathway-site/supabase/schema.sql)
--   - Pathway CRM queries in insights/page.tsx & insights/new/new-post-client.tsx
--   - Phase 1A strict owner-only write RLS (public.is_crm_owner())
-- DO NOT APPLY UNTIL APPROVED.
-- ==============================================================================

BEGIN;

-- ── 1. BLOG CATEGORIES ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.blog_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 2. BLOG POSTS ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.blog_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  excerpt TEXT,
  content TEXT NOT NULL,
  cover_image TEXT,
  category_id UUID REFERENCES public.blog_categories(id) ON DELETE SET NULL,
  author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  author TEXT NOT NULL DEFAULT 'Pathway Team',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  is_published BOOLEAN NOT NULL DEFAULT false,
  published_at TIMESTAMPTZ,
  seo_title TEXT,
  seo_description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_blog_posts_published
  ON public.blog_posts (is_published, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_blog_posts_category_id
  ON public.blog_posts (category_id);

CREATE INDEX IF NOT EXISTS idx_blog_posts_author_id
  ON public.blog_posts (author_id);

-- ── 3. UPDATED_AT & PUBLISHING STATE TRIGGERS ─────────────────────────────────
CREATE OR REPLACE FUNCTION public.touch_blog_categories_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_touch_blog_categories_updated_at ON public.blog_categories;
CREATE TRIGGER trg_touch_blog_categories_updated_at
  BEFORE UPDATE ON public.blog_categories
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_blog_categories_updated_at();

CREATE OR REPLACE FUNCTION public.sync_blog_post_lifecycle()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();

  -- Keep status & is_published synchronized regardless of which field a caller sets
  IF TG_OP = 'INSERT' THEN
    IF NEW.is_published = true AND NEW.status = 'draft' THEN
      NEW.status := 'published';
    ELSIF NEW.status = 'published' AND NEW.is_published = false THEN
      NEW.is_published := true;
    END IF;
  ELSE
    IF NEW.is_published IS DISTINCT FROM OLD.is_published THEN
      NEW.status := CASE WHEN NEW.is_published THEN 'published' ELSE 'draft' END;
    ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
      NEW.is_published := (NEW.status = 'published');
    END IF;
  END IF;

  IF NEW.is_published = true AND NEW.published_at IS NULL THEN
    NEW.published_at := NOW();
  ELSIF NEW.is_published = false THEN
    NEW.published_at := NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_blog_post_lifecycle ON public.blog_posts;
CREATE TRIGGER trg_sync_blog_post_lifecycle
  BEFORE INSERT OR UPDATE ON public.blog_posts
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_blog_post_lifecycle();

-- ── 4. ROW LEVEL SECURITY & LEAST-PRIVILEGE GRANTS ────────────────────────────
ALTER TABLE public.blog_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.blog_categories FROM anon;
REVOKE ALL ON TABLE public.blog_posts FROM anon;
GRANT SELECT ON TABLE public.blog_categories TO anon;
GRANT SELECT ON TABLE public.blog_posts TO anon;

-- Public website: read categories and ONLY live published articles
DROP POLICY IF EXISTS "Public can read blog categories" ON public.blog_categories;
DROP POLICY IF EXISTS "Public can read blog_categories" ON public.blog_categories;
CREATE POLICY "Public can read blog_categories"
  ON public.blog_categories FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Public can read published posts" ON public.blog_posts;
DROP POLICY IF EXISTS "Public can read published blog_posts" ON public.blog_posts;
CREATE POLICY "Public can read published blog_posts"
  ON public.blog_posts FOR SELECT
  TO anon, authenticated
  USING (
    is_published = true
    AND status = 'published'
    AND (published_at IS NULL OR published_at <= NOW())
  );

-- CRM Owners: full editorial & category management
DROP POLICY IF EXISTS "Authenticated users can manage blog_categories" ON public.blog_categories;
DROP POLICY IF EXISTS "Owners full access blog_categories" ON public.blog_categories;
CREATE POLICY "Owners full access blog_categories"
  ON public.blog_categories FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Authenticated users can manage blog_posts" ON public.blog_posts;
DROP POLICY IF EXISTS "Owners full access blog_posts" ON public.blog_posts;
CREATE POLICY "Owners full access blog_posts"
  ON public.blog_posts FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

COMMIT;
