-- ==============================================================================
-- PATHWAY PHASE 1A SECURITY ROLLBACK
-- Reverts Phase 1A RLS policies, triggers, and helper functions if needed.
-- ==============================================================================

BEGIN;

-- Drop Phase 1A policies
DROP POLICY IF EXISTS "Public can read published destinations" ON public.destinations;
DROP POLICY IF EXISTS "Public can read published services" ON public.services;
DROP POLICY IF EXISTS "Public can read published success_stories" ON public.success_stories;
DROP POLICY IF EXISTS "Public can read published faqs" ON public.faqs;
DROP POLICY IF EXISTS "Anon can insert leads" ON public.leads;
DROP POLICY IF EXISTS "Anon can insert consultations" ON public.consultations;
DROP POLICY IF EXISTS "Anon can insert contact submissions" ON public.contact_submissions;

DROP POLICY IF EXISTS "Owners full access profiles" ON public.profiles;
DROP POLICY IF EXISTS "Owners full access destinations" ON public.destinations;
DROP POLICY IF EXISTS "Owners full access universities" ON public.universities;
DROP POLICY IF EXISTS "Owners full access leads" ON public.leads;
DROP POLICY IF EXISTS "Owners full access students" ON public.students;
DROP POLICY IF EXISTS "Owners full access parents" ON public.parents;
DROP POLICY IF EXISTS "Owners full access applications" ON public.applications;
DROP POLICY IF EXISTS "Owners full access app_history" ON public.application_status_history;
DROP POLICY IF EXISTS "Owners full access documents" ON public.documents;
DROP POLICY IF EXISTS "Owners full access vault_devices" ON public.vault_devices;
DROP POLICY IF EXISTS "Owners full access tasks" ON public.tasks;
DROP POLICY IF EXISTS "Owners full access appointments" ON public.appointments;
DROP POLICY IF EXISTS "Owners full access payments" ON public.payments;
DROP POLICY IF EXISTS "Owners full access communications" ON public.communications;
DROP POLICY IF EXISTS "Owners full access notes" ON public.notes;
DROP POLICY IF EXISTS "Owners read audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Owners insert audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Owners full access notifications" ON public.notifications;
DROP POLICY IF EXISTS "Owners full access consultations" ON public.consultations;
DROP POLICY IF EXISTS "Owners full access contact_submissions" ON public.contact_submissions;
DROP POLICY IF EXISTS "Owners full access services" ON public.services;
DROP POLICY IF EXISTS "Owners full access success_stories" ON public.success_stories;
DROP POLICY IF EXISTS "Owners full access faqs" ON public.faqs;

-- Drop trigger and functions
DROP TRIGGER IF EXISTS trg_prevent_profile_role_escalation ON public.profiles;
DROP FUNCTION IF EXISTS public.prevent_profile_role_escalation();
DROP FUNCTION IF EXISTS public.is_crm_owner();

-- Restore previous generic authenticated & public policies
CREATE POLICY "Public can read destinations" ON public.destinations FOR SELECT USING (true);
CREATE POLICY "Public can read universities" ON public.universities FOR SELECT USING (true);
CREATE POLICY "Public can read services" ON public.services FOR SELECT USING (true);
CREATE POLICY "Public can read success_stories" ON public.success_stories FOR SELECT USING (true);
CREATE POLICY "Public can read faqs" ON public.faqs FOR SELECT USING (true);

CREATE POLICY "Public can insert leads" ON public.leads FOR INSERT WITH CHECK (true);
CREATE POLICY "Public can insert consultations" ON public.consultations FOR INSERT WITH CHECK (true);
CREATE POLICY "Public can insert contact submissions" ON public.contact_submissions FOR INSERT WITH CHECK (true);

CREATE POLICY "Authenticated full access profiles" ON public.profiles FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access destinations" ON public.destinations FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access universities" ON public.universities FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access leads" ON public.leads FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access students" ON public.students FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access parents" ON public.parents FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access applications" ON public.applications FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access app_history" ON public.application_status_history FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access documents" ON public.documents FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access vault_devices" ON public.vault_devices FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access tasks" ON public.tasks FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access appointments" ON public.appointments FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access payments" ON public.payments FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access communications" ON public.communications FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access notes" ON public.notes FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access audit_logs" ON public.audit_logs FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access notifications" ON public.notifications FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access consultations" ON public.consultations FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access contact_submissions" ON public.contact_submissions FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access services" ON public.services FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access success_stories" ON public.success_stories FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Authenticated full access faqs" ON public.faqs FOR ALL USING (auth.role() = 'authenticated');

COMMIT;
