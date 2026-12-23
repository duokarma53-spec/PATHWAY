-- ==============================================================================
-- PATHWAY CRM — PHASE 1B DATA SAVING ROLLBACK
-- Note: Dropping lead_timeline or tightening CHECK constraints will fail if rows
-- using the new values exist; coerce/clean first if rolling back.
-- ==============================================================================

-- 1. Map deposit_pending back to unconditional_offer_received before restoring CHECK
UPDATE applications
SET status = 'unconditional_offer_received'
WHERE status = 'deposit_pending';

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
      'fee_deposit_paid',
      'cas_i20_issued',
      'visa_applied',
      'visa_approved_enrolled',
      'rejected',
      'withdrawn'
    )
  );

-- 2. Restore original tasks.category CHECK constraint
UPDATE tasks
SET category = 'follow_up'
WHERE category IN ('whatsapp_follow_up', 'email_follow_up', 'custom');

ALTER TABLE tasks DROP CONSTRAINT IF EXISTS tasks_category_check;
ALTER TABLE tasks
  ADD CONSTRAINT tasks_category_check CHECK (
    category IN (
      'follow_up',
      'document_collection',
      'application_submission',
      'interview_prep',
      'visa_filing',
      'fee_reminder'
    )
  );

-- 3. Drop lead_timeline policy & table
DROP POLICY IF EXISTS "Owner full access lead_timeline" ON lead_timeline;
DROP TABLE IF EXISTS lead_timeline;
