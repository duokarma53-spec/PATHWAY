-- ==============================================================================
-- PATHWAY WEBSITE SECURITY, PRIVACY & DPDP COMPLIANCE MIGRATION
-- Closes unrestricted public inserts, adds consent proof, rate limits,
-- privacy/rights requests, security monitoring, and retention automation.
-- ==============================================================================

BEGIN;

-- ── 1. Leads Data Minimization & Retention Metadata ───────────────────────────
ALTER TABLE public.leads
  ADD COLUMN IF NOT EXISTS consent_given BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS policy_version TEXT,
  ADD COLUMN IF NOT EXISTS consent_timestamp TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS marketing_consent BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_under_18 BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT,
  ADD COLUMN IF NOT EXISTS submission_digest TEXT,
  ADD COLUMN IF NOT EXISTS retention_expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '180 days');

CREATE UNIQUE INDEX IF NOT EXISTS idx_leads_idempotency_key
  ON public.leads (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_leads_submission_digest
  ON public.leads (submission_digest, created_at DESC)
  WHERE submission_digest IS NOT NULL;

-- ── 2. Consent Records ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.consent_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID REFERENCES public.leads(id) ON DELETE SET NULL,
  form_type TEXT NOT NULL CHECK (form_type IN ('enquiry', 'privacy_request', 'cookie_preference')),
  policy_version TEXT NOT NULL,
  consent_purpose TEXT NOT NULL,
  consent_given BOOLEAN NOT NULL,
  marketing_consent BOOLEAN NOT NULL DEFAULT false,
  policy_acknowledged BOOLEAN NOT NULL DEFAULT false,
  is_under_18 BOOLEAN NOT NULL DEFAULT false,
  guardian_name TEXT,
  guardian_relationship TEXT,
  guardian_consent BOOLEAN NOT NULL DEFAULT false,
  cookie_categories JSONB,
  withdrawn_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 3. Data Subject / Privacy Rights Requests ─────────────────────────────────
CREATE TABLE IF NOT EXISTS public.privacy_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code TEXT NOT NULL UNIQUE,
  request_type TEXT NOT NULL CHECK (
    request_type IN (
      'access',
      'correction',
      'deletion',
      'consent_withdrawal',
      'marketing_unsubscribe',
      'grievance'
    )
  ),
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  details TEXT NOT NULL,
  policy_version TEXT NOT NULL DEFAULT '2026.1',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'completed', 'rejected')),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 4. Server-Side Rate Limit Buckets (Hashed, Zero Plaintext IPs) ────────────
CREATE TABLE IF NOT EXISTS public.form_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  attempt_count INTEGER NOT NULL DEFAULT 1,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── 5. Security Events & Anomaly Log (CERT-In aligned minimal telemetry) ──────
CREATE TABLE IF NOT EXISTS public.security_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warn', 'high')),
  route TEXT NOT NULL,
  bucket_hash TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_security_events_created_at
  ON public.security_events (created_at DESC);

-- ── 6. Configurable Retention Policy ──────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.retention_settings (
  id TEXT PRIMARY KEY DEFAULT 'global',
  enquiry_retention_days INTEGER NOT NULL DEFAULT 180 CHECK (enquiry_retention_days BETWEEN 30 AND 1825),
  rate_limit_retention_hours INTEGER NOT NULL DEFAULT 24 CHECK (rate_limit_retention_hours BETWEEN 1 AND 168),
  security_log_retention_days INTEGER NOT NULL DEFAULT 180 CHECK (security_log_retention_days BETWEEN 30 AND 730),
  consent_audit_retention_days INTEGER NOT NULL DEFAULT 730 CHECK (consent_audit_retention_days BETWEEN 180 AND 3650),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.retention_settings (id) VALUES ('global')
ON CONFLICT (id) DO NOTHING;

-- ── 7. Close Unrestricted Public Inserts & Enforce Strict RLS ─────────────────
DROP POLICY IF EXISTS "Anon can insert leads" ON public.leads;
DROP POLICY IF EXISTS "Public can insert leads" ON public.leads;
DROP POLICY IF EXISTS "Anon can insert consultations" ON public.consultations;
DROP POLICY IF EXISTS "Public can insert consultations" ON public.consultations;
DROP POLICY IF EXISTS "Anon can insert contact submissions" ON public.contact_submissions;
DROP POLICY IF EXISTS "Public can insert contact submissions" ON public.contact_submissions;

ALTER TABLE public.consent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.privacy_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.form_rate_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.retention_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners full access consent_records" ON public.consent_records;
CREATE POLICY "Owners full access consent_records"
  ON public.consent_records FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access privacy_requests" ON public.privacy_requests;
CREATE POLICY "Owners full access privacy_requests"
  ON public.privacy_requests FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access form_rate_limits" ON public.form_rate_limits;
CREATE POLICY "Owners full access form_rate_limits"
  ON public.form_rate_limits FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access security_events" ON public.security_events;
CREATE POLICY "Owners full access security_events"
  ON public.security_events FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access retention_settings" ON public.retention_settings;
CREATE POLICY "Owners full access retention_settings"
  ON public.retention_settings FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

-- ── 8. Rate-Limit & Safe Public Submission RPCs ───────────────────────────────
CREATE OR REPLACE FUNCTION public.check_and_increment_rate_limit(
  p_bucket_key TEXT,
  p_limit INTEGER,
  p_window_seconds INTEGER
) RETURNS BOOLEAN AS $$
DECLARE
  v_now TIMESTAMPTZ := NOW();
  v_count INTEGER;
  v_start TIMESTAMPTZ;
BEGIN
  SELECT attempt_count, window_started_at
    INTO v_count, v_start
    FROM public.form_rate_limits
    WHERE bucket_key = p_bucket_key
    FOR UPDATE;

  IF NOT FOUND OR (v_now - v_start) > make_interval(secs => p_window_seconds) THEN
    INSERT INTO public.form_rate_limits (bucket_key, attempt_count, window_started_at, last_attempt_at)
    VALUES (p_bucket_key, 1, v_now, v_now)
    ON CONFLICT (bucket_key) DO UPDATE
      SET attempt_count = 1,
          window_started_at = v_now,
          last_attempt_at = v_now;
    RETURN true;
  END IF;

  IF v_count >= p_limit THEN
    RETURN false;
  END IF;

  UPDATE public.form_rate_limits
    SET attempt_count = v_count + 1,
        last_attempt_at = v_now
    WHERE bucket_key = p_bucket_key;

  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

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

CREATE OR REPLACE FUNCTION public.submit_privacy_request(
  p_reference_code TEXT,
  p_request_type TEXT,
  p_full_name TEXT,
  p_email TEXT,
  p_phone TEXT,
  p_details TEXT,
  p_policy_version TEXT
) RETURNS JSONB AS $$
BEGIN
  INSERT INTO public.privacy_requests (
    reference_code,
    request_type,
    full_name,
    email,
    phone,
    details,
    policy_version
  ) VALUES (
    p_reference_code,
    p_request_type,
    left(trim(p_full_name), 120),
    NULLIF(left(trim(COALESCE(p_email, '')), 180), ''),
    NULLIF(left(trim(COALESCE(p_phone, '')), 25), ''),
    left(trim(p_details), 1200),
    p_policy_version
  );

  -- Record consent withdrawal/marketing unsubscribe automatically when requested
  IF p_request_type = 'consent_withdrawal' THEN
    INSERT INTO public.consent_records (
      form_type, policy_version, consent_purpose, consent_given, withdrawn_at
    ) VALUES (
      'privacy_request', p_policy_version, 'Consent withdrawn via website privacy request', false, NOW()
    );
  END IF;

  RETURN jsonb_build_object('ok', true, 'reference_code', p_reference_code);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Automatic data retention cleanup function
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

  -- Delete expired unconverted website enquiries only when not converted to an enrolled student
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

COMMIT;
