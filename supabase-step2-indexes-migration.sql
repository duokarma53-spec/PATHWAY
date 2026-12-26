-- ==============================================================================
-- PATHWAY CRM STEP 2 — PERFORMANCE INDEXES (IDEMPOTENT)
-- Covers filter, sort, foreign-key, and is_crm_owner() RLS lookups
-- Apply in Supabase SQL Editor.
-- ==============================================================================

BEGIN;

-- 1. Speed up is_crm_owner() RLS checks executed on every authenticated query
CREATE INDEX IF NOT EXISTS idx_profiles_auth_user_role
  ON public.profiles (auth_user_id, role);
CREATE INDEX IF NOT EXISTS idx_profiles_id_role
  ON public.profiles (id, role);

-- 2. Leads pagination, sorting, tab filtering, and counsellor filtering
CREATE INDEX IF NOT EXISTS idx_leads_created_at_desc
  ON public.leads (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_status_created
  ON public.leads (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_source_created
  ON public.leads (lead_source, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leads_assigned_counsellor
  ON public.leads (assigned_counsellor);

-- 3. Students & Pending Documents
CREATE INDEX IF NOT EXISTS idx_students_created_at_desc
  ON public.students (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_students_status_created
  ON public.students (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_students_counsellor
  ON public.students (assigned_counsellor);

-- 4. Applications
CREATE INDEX IF NOT EXISTS idx_applications_created_at_desc
  ON public.applications (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_applications_status_created
  ON public.applications (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_applications_student_id
  ON public.applications (student_id);

-- 5. Tasks & Follow-ups
CREATE INDEX IF NOT EXISTS idx_tasks_due_date_status
  ON public.tasks (status, due_date ASC);
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to
  ON public.tasks (assigned_to);
CREATE INDEX IF NOT EXISTS idx_tasks_student_id
  ON public.tasks (student_id);
CREATE INDEX IF NOT EXISTS idx_tasks_lead_id
  ON public.tasks (lead_id);

-- 6. Appointments
CREATE INDEX IF NOT EXISTS idx_appointments_scheduled_at
  ON public.appointments (scheduled_at ASC);
CREATE INDEX IF NOT EXISTS idx_appointments_counsellor_status
  ON public.appointments (counsellor_id, status, scheduled_at);

-- 7. Payments, Documents & Audit Logs
CREATE INDEX IF NOT EXISTS idx_payments_status_created
  ON public.payments (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_student_id
  ON public.payments (student_id);
CREATE INDEX IF NOT EXISTS idx_documents_student_pending
  ON public.documents (student_id, pending_local_delete, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at_desc
  ON public.audit_logs (created_at DESC);

COMMIT;
