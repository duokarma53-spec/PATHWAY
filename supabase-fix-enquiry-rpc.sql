-- ==============================================================================
-- HOTFIX: Align submit_public_enquiry & purge_expired_privacy_data with
-- actual public.leads columns (destination, course, lead_source, message, status='new').
-- Fixes HTTP 500 ("column destination_country of relation leads does not exist").
-- ==============================================================================

BEGIN;

ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS destination TEXT,
  ADD COLUMN IF NOT EXISTS course TEXT,
  ADD COLUMN IF NOT EXISTS lead_source TEXT DEFAULT 'Website Inquiry',
  ADD COLUMN IF NOT EXISTS message TEXT,
  ADD COLUMN IF NOT EXISTS notes TEXT;

CREATE OR REPLACE FUNCTION public.submit_public_enquiry(
  p_full_name TEXT,
  p_phone TEXT,
  p_email TEXT,
  p_service TEXT,
  p_message TEXT,
  p_idempotency_key TEXT,
  p_submission_digest TEXT,
  p_policy_version TEXT,
  p_consent_given BOOLEAN,
  p_marketing_consent BOOLEAN,
  p_policy_acknowledged BOOLEAN,
  p_is_under_18 BOOLEAN,
  p_guardian_name TEXT,
  p_guardian_relationship TEXT,
  p_guardian_consent BOOLEAN
) RETURNS JSONB AS $$
DECLARE
  v_existing_id UUID;
  v_lead_id UUID;
  v_retention_days INTEGER := 180;
BEGIN
  IF p_consent_given IS NOT TRUE THEN
    RAISE EXCEPTION 'Explicit consent is required';
  END IF;

  IF p_is_under_18 IS TRUE AND (p_guardian_consent IS NOT TRUE OR COALESCE(trim(p_guardian_name), '') = '') THEN
    RAISE EXCEPTION 'Verifiable parent or guardian consent is required for applicants under 18';
  END IF;

  -- Idempotency return if exact same key was already processed
  IF p_idempotency_key IS NOT NULL THEN
    SELECT id INTO v_existing_id FROM public.leads WHERE idempotency_key = p_idempotency_key LIMIT 1;
    IF v_existing_id IS NOT NULL THEN
      RETURN jsonb_build_object('ok', true, 'duplicate', false, 'idempotent', true);
    END IF;
  END IF;

  -- Duplicate check within last 15 minutes
  IF EXISTS (
    SELECT 1 FROM public.leads
    WHERE submission_digest = p_submission_digest
      AND created_at > NOW() - INTERVAL '15 minutes'
  ) THEN
    RETURN jsonb_build_object('ok', false, 'duplicate', true);
  END IF;

  SELECT enquiry_retention_days INTO v_retention_days FROM public.retention_settings WHERE id = 'global';
  v_retention_days := COALESCE(v_retention_days, 180);

  INSERT INTO public.leads (
    full_name,
    phone,
    email,
    destination,
    course,
    lead_source,
    status,
    message,
    notes,
    consent_given,
    policy_version,
    consent_timestamp,
    marketing_consent,
    is_under_18,
    idempotency_key,
    submission_digest,
    retention_expires_at
  ) VALUES (
    left(trim(p_full_name), 120),
    left(trim(p_phone), 25),
    NULLIF(left(trim(COALESCE(p_email, '')), 180), ''),
    left(trim(COALESCE(p_service, 'Not decided yet')), 80),
    left(trim(COALESCE(p_service, 'Not decided yet')), 80),
    'Website Inquiry',
    'new',
    NULLIF(left(trim(COALESCE(p_message, '')), 800), ''),
    jsonb_build_object(
      'interested_service', left(trim(COALESCE(p_service, '')), 80),
      'user_message', left(trim(COALESCE(p_message, '')), 800),
      'is_under_18', p_is_under_18
    )::text,
    true,
    p_policy_version,
    NOW(),
    COALESCE(p_marketing_consent, false),
    COALESCE(p_is_under_18, false),
    p_idempotency_key,
    p_submission_digest,
    NOW() + make_interval(days => v_retention_days)
  ) RETURNING id INTO v_lead_id;

  INSERT INTO public.consent_records (
    lead_id,
    form_type,
    policy_version,
    consent_purpose,
    consent_given,
    marketing_consent,
    policy_acknowledged,
    is_under_18,
    guardian_name,
    guardian_relationship,
    guardian_consent
  ) VALUES (
    v_lead_id,
    'enquiry',
    p_policy_version,
    'Consultancy enquiry response and student counselling support',
    true,
    COALESCE(p_marketing_consent, false),
    COALESCE(p_policy_acknowledged, false),
    COALESCE(p_is_under_18, false),
    NULLIF(left(trim(COALESCE(p_guardian_name, '')), 120), ''),
    NULLIF(left(trim(COALESCE(p_guardian_relationship, '')), 60), ''),
    COALESCE(p_guardian_consent, false)
  );

  RETURN jsonb_build_object('ok', true, 'duplicate', false, 'idempotent', false);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.purge_expired_privacy_data()
RETURNS JSONB AS $$
DECLARE
  v_rl_hours INTEGER := 24;
  v_sec_days INTEGER := 180;
  v_rl_deleted INTEGER := 0;
  v_sec_deleted INTEGER := 0;
  v_leads_deleted INTEGER := 0;
BEGIN
  SELECT rate_limit_retention_hours, security_log_retention_days
    INTO v_rl_hours, v_sec_days
    FROM public.retention_settings
    WHERE id = 'global';

  DELETE FROM public.form_rate_limits
    WHERE last_attempt_at < NOW() - make_interval(hours => COALESCE(v_rl_hours, 24));
  GET DIAGNOSTICS v_rl_deleted = ROW_COUNT;

  DELETE FROM public.security_events
    WHERE created_at < NOW() - make_interval(days => COALESCE(v_sec_days, 180));
  GET DIAGNOSTICS v_sec_deleted = ROW_COUNT;

  DELETE FROM public.leads
    WHERE lead_source = 'Website Inquiry'
      AND status IN ('new', 'New Inquiry')
      AND retention_expires_at IS NOT NULL
      AND retention_expires_at < NOW();
  GET DIAGNOSTICS v_leads_deleted = ROW_COUNT;

  RETURN jsonb_build_object(
    'rate_limits_purged', v_rl_deleted,
    'security_events_purged', v_sec_deleted,
    'expired_enquiries_purged', v_leads_deleted
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION public.submit_public_enquiry(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, TEXT, TEXT, BOOLEAN
) TO anon, authenticated, service_role;

COMMIT;
