-- ==============================================================================
-- ROLLBACK FOR PATHWAY BLOG SYSTEM MIGRATION
-- ==============================================================================

BEGIN;

DROP POLICY IF EXISTS "Owners full access blog_posts" ON public.blog_posts;
DROP POLICY IF EXISTS "Public can read published blog_posts" ON public.blog_posts;
DROP POLICY IF EXISTS "Owners full access blog_categories" ON public.blog_categories;
DROP POLICY IF EXISTS "Public can read blog_categories" ON public.blog_categories;

DROP TRIGGER IF EXISTS trg_sync_blog_post_lifecycle ON public.blog_posts;
DROP FUNCTION IF EXISTS public.sync_blog_post_lifecycle();

DROP TRIGGER IF EXISTS trg_touch_blog_categories_updated_at ON public.blog_categories;
DROP FUNCTION IF EXISTS public.touch_blog_categories_updated_at();

DROP TABLE IF EXISTS public.blog_posts;
DROP TABLE IF EXISTS public.blog_categories;

COMMIT;
