-- ==============================================================================
-- UNIVERSITIES DUPLICATE PREVENTION & AUDIT SCRIPT
-- Purpose:
--   1. Inspect existing duplicate rows in public.universities (READ-ONLY).
--   2. Enforce database-level uniqueness on normalized (name, country, city)
--      so duplicate inserts are blocked even under concurrent requests.
-- Safety:
--   - Does NOT delete, merge, or overwrite any existing production records.
--   - If duplicates already exist, CREATE UNIQUE INDEX will safely abort so
--     you can review and resolve them manually while preserving linked IDs.
-- ==============================================================================

-- 1. READ-ONLY DUPLICATE AUDIT (run first to inspect existing records)
SELECT
  lower(regexp_replace(btrim(name), '\s+', ' ', 'g')) AS norm_name,
  lower(regexp_replace(btrim(coalesce(country, '')), '\s+', ' ', 'g')) AS norm_country,
  lower(regexp_replace(btrim(coalesce(city, '')), '\s+', ' ', 'g')) AS norm_city,
  COUNT(*) AS duplicate_count,
  array_agg(id ORDER BY created_at ASC) AS record_ids,
  array_agg(name ORDER BY created_at ASC) AS record_names
FROM public.universities
GROUP BY 1, 2, 3
HAVING COUNT(*) > 1
ORDER BY duplicate_count DESC, norm_name ASC;

-- 2. DATABASE-LEVEL UNIQUE INDEX (safe & atomic against race conditions)
-- Uniqueness key: normalized name + normalized country + normalized city
-- (Allows distinct campuses in different cities or countries.)
CREATE UNIQUE INDEX IF NOT EXISTS universities_unique_normalized_idx
ON public.universities (
  lower(regexp_replace(btrim(name), '\s+', ' ', 'g')),
  lower(regexp_replace(btrim(coalesce(country, '')), '\s+', ' ', 'g')),
  lower(regexp_replace(btrim(coalesce(city, '')), '\s+', ' ', 'g'))
);
