-- ==============================================================================
-- PATHWAY PHASE 1A SECURITY MIGRATION (IDEMPOTENT)
-- Enforces strict RLS for public website (anon) vs. authenticated CRM owners,
-- links profiles to auth.users, prevents self-role changes, and locks audit_logs.
-- ==============================================================================

BEGIN;

-- ── 1. Link profiles to Supabase Auth users ───────────────────────────────────
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS auth_user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL;

-- Backfill/register existing Supabase Auth users as owners if not already present
INSERT INTO public.profiles (id, auth_user_id, email, full_name, role)
SELECT
  u.id,
  u.id,
  u.email,
  COALESCE(NULLIF(u.raw_user_meta_data->>'full_name', ''), split_part(u.email, '@', 1)),
  'Super Admin'
FROM auth.users u
WHERE u.email IS NOT NULL
ON CONFLICT (email) DO UPDATE
  SET auth_user_id = EXCLUDED.auth_user_id;

-- ── 2. Helper function: verify authenticated user is an active CRM Owner ──────
CREATE OR REPLACE FUNCTION public.is_crm_owner()
RETURNS BOOLEAN AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE (p.auth_user_id = auth.uid() OR p.id = auth.uid())
        AND p.role IN ('Super Admin', 'Admin')
    );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- ── 3. Prevent any authenticated user from changing their own or others' role ─
CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS TRIGGER AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND current_setting('role', true) <> 'service_role' THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Forbidden: users cannot modify profile roles';
    END IF;
    IF NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id THEN
      RAISE EXCEPTION 'Forbidden: users cannot modify auth_user_id';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_prevent_profile_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_role_escalation();

-- ── 4. Drop legacy insecure / overly broad RLS policies ───────────────────────
-- Public / Anon demo & overly permissive policies
DROP POLICY IF EXISTS "Anon read for demo students" ON public.students;
DROP POLICY IF EXISTS "Anon read for demo applications" ON public.applications;
DROP POLICY IF EXISTS "Anon read for demo documents" ON public.documents;
DROP POLICY IF EXISTS "Anon read for demo tasks" ON public.tasks;
DROP POLICY IF EXISTS "Anon read for demo appointments" ON public.appointments;
DROP POLICY IF EXISTS "Anon read for demo payments" ON public.payments;
DROP POLICY IF EXISTS "Anon read for demo profiles" ON public.profiles;

DROP POLICY IF EXISTS "Public can read destinations" ON public.destinations;
DROP POLICY IF EXISTS "Public can read universities" ON public.universities;
DROP POLICY IF EXISTS "Public can read services" ON public.services;
DROP POLICY IF EXISTS "Public can read success_stories" ON public.success_stories;
DROP POLICY IF EXISTS "Public can read faqs" ON public.faqs;

DROP POLICY IF EXISTS "Public can read leads" ON public.leads;
DROP POLICY IF EXISTS "Public can update leads" ON public.leads;
DROP POLICY IF EXISTS "Public can delete leads" ON public.leads;
DROP POLICY IF EXISTS "Public can insert leads" ON public.leads;
DROP POLICY IF EXISTS "Public can insert consultations" ON public.consultations;
DROP POLICY IF EXISTS "Public can insert contact submissions" ON public.contact_submissions;

-- Generic authenticated policies from older schemas
DROP POLICY IF EXISTS "Authenticated full access profiles" ON public.profiles;
DROP POLICY IF EXISTS "Authenticated full access destinations" ON public.destinations;
DROP POLICY IF EXISTS "Authenticated full access universities" ON public.universities;
DROP POLICY IF EXISTS "Authenticated full access leads" ON public.leads;
DROP POLICY IF EXISTS "Authenticated full access students" ON public.students;
DROP POLICY IF EXISTS "Authenticated full access parents" ON public.parents;
DROP POLICY IF EXISTS "Authenticated full access applications" ON public.applications;
DROP POLICY IF EXISTS "Authenticated full access app_history" ON public.application_status_history;
DROP POLICY IF EXISTS "Authenticated full access documents" ON public.documents;
DROP POLICY IF EXISTS "Authenticated full access vault_devices" ON public.vault_devices;
DROP POLICY IF EXISTS "Authenticated full access tasks" ON public.tasks;
DROP POLICY IF EXISTS "Authenticated full access appointments" ON public.appointments;
DROP POLICY IF EXISTS "Authenticated full access payments" ON public.payments;
DROP POLICY IF EXISTS "Authenticated full access communications" ON public.communications;
DROP POLICY IF EXISTS "Authenticated full access notes" ON public.notes;
DROP POLICY IF EXISTS "Authenticated full access audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "Authenticated full access notifications" ON public.notifications;
DROP POLICY IF EXISTS "Authenticated full access consultations" ON public.consultations;
DROP POLICY IF EXISTS "Authenticated full access contact_submissions" ON public.contact_submissions;
DROP POLICY IF EXISTS "Authenticated full access services" ON public.services;
DROP POLICY IF EXISTS "Authenticated full access success_stories" ON public.success_stories;
DROP POLICY IF EXISTS "Authenticated full access faqs" ON public.faqs;

-- ── 5. Public Website Policies (Strict Anon Read Published + Insert Only) ─────
DROP POLICY IF EXISTS "Public can read published destinations" ON public.destinations;
CREATE POLICY "Public can read published destinations"
  ON public.destinations FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

DROP POLICY IF EXISTS "Public can read published services" ON public.services;
CREATE POLICY "Public can read published services"
  ON public.services FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

DROP POLICY IF EXISTS "Public can read published success_stories" ON public.success_stories;
CREATE POLICY "Public can read published success_stories"
  ON public.success_stories FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

DROP POLICY IF EXISTS "Public can read published faqs" ON public.faqs;
CREATE POLICY "Public can read published faqs"
  ON public.faqs FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

-- Anon can ONLY submit inquiries/leads (no SELECT, UPDATE, DELETE)
DROP POLICY IF EXISTS "Anon can insert leads" ON public.leads;
CREATE POLICY "Anon can insert leads"
  ON public.leads FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Anon can insert consultations" ON public.consultations;
CREATE POLICY "Anon can insert consultations"
  ON public.consultations FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Anon can insert contact submissions" ON public.contact_submissions;
CREATE POLICY "Anon can insert contact submissions"
  ON public.contact_submissions FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- ── 6. Owner Policies (Restricted to verified CRM Owners in profiles) ────────
DROP POLICY IF EXISTS "Owners full access profiles" ON public.profiles;
CREATE POLICY "Owners full access profiles"
  ON public.profiles FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access destinations" ON public.destinations;
CREATE POLICY "Owners full access destinations"
  ON public.destinations FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access universities" ON public.universities;
CREATE POLICY "Owners full access universities"
  ON public.universities FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access leads" ON public.leads;
CREATE POLICY "Owners full access leads"
  ON public.leads FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access students" ON public.students;
CREATE POLICY "Owners full access students"
  ON public.students FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access parents" ON public.parents;
CREATE POLICY "Owners full access parents"
  ON public.parents FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access applications" ON public.applications;
CREATE POLICY "Owners full access applications"
  ON public.applications FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access app_history" ON public.application_status_history;
CREATE POLICY "Owners full access app_history"
  ON public.application_status_history FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access documents" ON public.documents;
CREATE POLICY "Owners full access documents"
  ON public.documents FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access vault_devices" ON public.vault_devices;
CREATE POLICY "Owners full access vault_devices"
  ON public.vault_devices FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access tasks" ON public.tasks;
CREATE POLICY "Owners full access tasks"
  ON public.tasks FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access appointments" ON public.appointments;
CREATE POLICY "Owners full access appointments"
  ON public.appointments FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access payments" ON public.payments;
CREATE POLICY "Owners full access payments"
  ON public.payments FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access communications" ON public.communications;
CREATE POLICY "Owners full access communications"
  ON public.communications FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access notes" ON public.notes;
CREATE POLICY "Owners full access notes"
  ON public.notes FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

-- Audit logs: append & read only (no UPDATE or DELETE allowed)
DROP POLICY IF EXISTS "Owners read audit_logs" ON public.audit_logs;
CREATE POLICY "Owners read audit_logs"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners insert audit_logs" ON public.audit_logs;
CREATE POLICY "Owners insert audit_logs"
  ON public.audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access notifications" ON public.notifications;
CREATE POLICY "Owners full access notifications"
  ON public.notifications FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access consultations" ON public.consultations;
CREATE POLICY "Owners full access consultations"
  ON public.consultations FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access contact_submissions" ON public.contact_submissions;
CREATE POLICY "Owners full access contact_submissions"
  ON public.contact_submissions FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access services" ON public.services;
CREATE POLICY "Owners full access services"
  ON public.services FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access success_stories" ON public.success_stories;
CREATE POLICY "Owners full access success_stories"
  ON public.success_stories FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

DROP POLICY IF EXISTS "Owners full access faqs" ON public.faqs;
CREATE POLICY "Owners full access faqs"
  ON public.faqs FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

COMMIT;
