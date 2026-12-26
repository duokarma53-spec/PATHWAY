-- ==============================================================================
-- PATHWAY EDUCATION UPDATES CLEANUP (APPROVED)
-- 1. Sets verification_status = 'rejected' for the 7 approved invalid/static rows
-- 2. Keeps JEE (Main) 2027 Application Correction Window 'approved' and removes
--    &nbsp; HTML entities from its description (no fabricated content)
-- 3. Asserts exact row counts inside the transaction (rolls back on mismatch)
-- ==============================================================================

BEGIN;

DO $$
DECLARE
  v_rejected_count INTEGER;
  v_cleaned_count INTEGER;
BEGIN
  UPDATE public.news_updates
  SET verification_status = 'rejected'
  WHERE id IN (
    '4b0ca299-37b3-4f47-823a-960b8efd7656', -- Documents | Joint Entrance Examination (Main)
    '6fe0b073-1b69-4341-a64c-e611a1851d43', -- 2026 Public Notices | Joint Entrance Examination (Main)
    'd93f9982-aab1-4cee-a5ba-c956d5482296', -- Contact Us | Joint Entrance Examination (Main)
    '810ff233-a4a1-4e30-9ae0-2f1988409304', -- Untitled - nta.ac.in
    'e4920925-b91d-4583-b5d7-5e1d84e00778', -- Fragment: "and engagement of Scribes are available on the NTA portal: ..."
    'd971970d-ce49-4667-8f60-031fe9794808', -- Syllabus for NEET (UG)-2026 Examination
    'b27009da-45f7-444f-9a57-b9fa8d0a15cd'  -- Syllabus 2027 | Joint Entrance Examination (Main)
  )
    AND verification_status <> 'rejected';

  GET DIAGNOSTICS v_rejected_count = ROW_COUNT;
  IF v_rejected_count <> 7 THEN
    RAISE EXCEPTION 'Expected 7 rows rejected, got %. Rolling back safely.', v_rejected_count;
  END IF;

  UPDATE public.news_updates
  SET
    verification_status = 'approved',
    description = NULLIF(
      trim(regexp_replace(replace(replace(coalesce(description, ''), '&nbsp;', ' '), chr(160), ' '), '\s+', ' ', 'g')),
      ''
    )
  WHERE id = '2b647b21-247c-48d0-b3aa-d5c2f15e67b5'; -- JEE (Main) 2027 - Session 1 Application Correction Window

  GET DIAGNOSTICS v_cleaned_count = ROW_COUNT;
  IF v_cleaned_count <> 1 THEN
    RAISE EXCEPTION 'Expected 1 JEE 2027 Correction Window row cleaned, got %. Rolling back safely.', v_cleaned_count;
  END IF;
END $$;

COMMIT;

-- Verification: inspect resulting state of all news_updates records
SELECT
  id,
  verification_status,
  category,
  headline,
  description,
  source_name,
  published_at
FROM public.news_updates
ORDER BY verification_status ASC, published_at DESC;
