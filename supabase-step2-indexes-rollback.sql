-- ==============================================================================
-- ROLLBACK FOR PATHWAY CRM STEP 2 PERFORMANCE INDEXES
-- ==============================================================================

BEGIN;

DROP INDEX IF EXISTS public.idx_profiles_auth_user_role;
DROP INDEX IF EXISTS public.idx_profiles_id_role;
DROP INDEX IF EXISTS public.idx_leads_created_at_desc;
DROP INDEX IF EXISTS public.idx_leads_status_created;
DROP INDEX IF EXISTS public.idx_leads_source_created;
DROP INDEX IF EXISTS public.idx_leads_assigned_counsellor;
DROP INDEX IF EXISTS public.idx_students_created_at_desc;
DROP INDEX IF EXISTS public.idx_students_status_created;
DROP INDEX IF EXISTS public.idx_students_counsellor;
DROP INDEX IF EXISTS public.idx_applications_created_at_desc;
DROP INDEX IF EXISTS public.idx_applications_status_created;
DROP INDEX IF EXISTS public.idx_applications_student_id;
DROP INDEX IF EXISTS public.idx_tasks_due_date_status;
DROP INDEX IF EXISTS public.idx_tasks_assigned_to;
DROP INDEX IF EXISTS public.idx_tasks_student_id;
DROP INDEX IF EXISTS public.idx_tasks_lead_id;
DROP INDEX IF EXISTS public.idx_appointments_scheduled_at;
DROP INDEX IF EXISTS public.idx_appointments_counsellor_status;
DROP INDEX IF EXISTS public.idx_payments_status_created;
DROP INDEX IF EXISTS public.idx_payments_student_id;
DROP INDEX IF EXISTS public.idx_documents_student_pending;
DROP INDEX IF EXISTS public.idx_audit_logs_created_at_desc;

COMMIT;
