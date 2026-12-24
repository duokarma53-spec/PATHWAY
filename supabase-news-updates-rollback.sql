-- Rollback for Pathway Education Updates migration
BEGIN;

DROP POLICY IF EXISTS "Owners full access news_sync_status" ON public.news_sync_status;
DROP POLICY IF EXISTS "Owners full access news_updates" ON public.news_updates;
DROP POLICY IF EXISTS "Public can read news_sync_status" ON public.news_sync_status;
DROP POLICY IF EXISTS "Public can read approved active news_updates" ON public.news_updates;

DROP TRIGGER IF EXISTS trg_touch_news_updates_updated_at ON public.news_updates;
DROP FUNCTION IF EXISTS public.touch_news_updates_updated_at();

DROP TABLE IF EXISTS public.news_sync_status;
DROP TABLE IF EXISTS public.news_updates;

COMMIT;
