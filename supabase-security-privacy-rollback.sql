-- Rollback for Pathway Website Security & Privacy Migration
BEGIN;

DROP FUNCTION IF EXISTS public.purge_expired_privacy_data();
DROP FUNCTION IF EXISTS public.submit_privacy_request(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.submit_public_enquiry(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, TEXT, TEXT, BOOLEAN);
DROP FUNCTION IF EXISTS public.check_and_increment_rate_limit(TEXT, INTEGER, INTEGER);

DROP TABLE IF EXISTS public.retention_settings;
DROP TABLE IF EXISTS public.security_events;
DROP TABLE IF EXISTS public.form_rate_limits;
DROP TABLE IF EXISTS public.privacy_requests;
DROP TABLE IF EXISTS public.consent_records;

DROP INDEX IF EXISTS idx_leads_submission_digest;
DROP INDEX IF EXISTS idx_leads_idempotency_key;

ALTER TABLE public.leads
  DROP COLUMN IF EXISTS retention_expires_at,
  DROP COLUMN IF EXISTS submission_digest,
  DROP COLUMN IF EXISTS idempotency_key,
  DROP COLUMN IF EXISTS is_under_18,
  DROP COLUMN IF EXISTS marketing_consent,
  DROP COLUMN IF EXISTS consent_timestamp,
  DROP COLUMN IF EXISTS policy_version,
  DROP COLUMN IF EXISTS consent_given;

CREATE POLICY "Anon can insert leads"
  ON public.leads FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

COMMIT;
