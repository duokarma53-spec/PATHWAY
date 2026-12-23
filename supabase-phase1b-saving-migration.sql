-- ==============================================================================
-- PATHWAY CRM — PHASE 1B DATA SAVING MIGRATION
-- Target: https://dhfuflpfgmgfipchitpq.supabase.co
--
-- Changes:
-- 1. Add 'deposit_pending' to applications.status CHECK constraint
-- 2. Create lead_timeline table with owner-only RLS
-- 3. Expand tasks.category CHECK constraint for WhatsApp/Email/Custom tasks
-- 4. Defensively drop legacy leads_status_check if still present
-- ==============================================================================

-- 1. Applications status CHECK constraint (+ 'deposit_pending')
ALTER TABLE applications DROP CONSTRAINT IF EXISTS applications_status_check;
ALTER TABLE applications
  ADD CONSTRAINT applications_status_check CHECK (
    status IN (
      'university_shortlisted',
      'documents_pending',
      'ready_to_apply',
      'application_submitted',
      'under_university_review',
      'conditional_offer_received',
      'unconditional_offer_received',
      'deposit_pending',
      'fee_deposit_paid',
      'cas_i20_issued',
      'visa_applied',
      'visa_approved_enrolled',
      'rejected',
      'withdrawn'
    )
  );

-- 2. Lead Timeline table
CREATE TABLE IF NOT EXISTS lead_timeline (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lead_id UUID NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  stage TEXT NOT NULL DEFAULT 'Staff Update',
  title TEXT NOT NULL,
  description TEXT,
  actor_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL DEFAULT 'Owner',
  completed BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lead_timeline_lead_id ON lead_timeline(lead_id, created_at DESC);

ALTER TABLE lead_timeline ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owner full access lead_timeline" ON lead_timeline;
CREATE POLICY "Owner full access lead_timeline"
  ON lead_timeline
  FOR ALL
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE lead_timeline;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 3. Expand tasks.category CHECK constraint
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_category_check;
ALTER TABLE tasks
  ADD CONSTRAINT tasks_category_check CHECK (
    category IN (
      'follow_up',
      'whatsapp_follow_up',
      'email_follow_up',
      'document_collection',
      'application_submission',
      'interview_prep',
      'visa_filing',
      'fee_reminder',
      'custom'
    )
  );

-- 4. Defensive cleanup on leads.status
ALTER TABLE leads DROP CONSTRAINT IF EXISTS leads_status_check;
