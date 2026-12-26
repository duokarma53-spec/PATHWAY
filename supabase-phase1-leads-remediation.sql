-- ==============================================================================
-- PATHWAY CRITICAL SECURITY REMEDIATION — PUBLIC.LEADS ANONYMOUS EXPOSURE
-- Prepared from live pg_policies and information_schema.role_table_grants:
--   - Removes permissive {public} SELECT policy: "Anon read for demo leads"
--   - Revokes direct table privileges (SELECT, INSERT, UPDATE, DELETE, etc.)
--     on public.leads from anon (website uses SECURITY DEFINER RPC)
--   - Preserves public.submit_public_enquiry(...) RPC execution for anon
--   - Preserves authenticated owner policy "Owners full access leads"
-- DO NOT RUN WITHOUT OWNER APPROVAL.
-- ==============================================================================

BEGIN;

ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

-- 1. Drop the exact exposing policy found in live pg_policies
DROP POLICY IF EXISTS "Anon read for demo leads" ON public.leads;

-- 2. Defensive drops for any legacy public/anon policies on leads
DROP POLICY IF EXISTS "Public can read leads" ON public.leads;
DROP POLICY IF EXISTS "Public can insert leads" ON public.leads;
DROP POLICY IF EXISTS "Public can update leads" ON public.leads;
DROP POLICY IF EXISTS "Public can delete leads" ON public.leads;
DROP POLICY IF EXISTS "Authenticated users can read all leads" ON public.leads;
DROP POLICY IF EXISTS "Authenticated users can insert leads" ON public.leads;
DROP POLICY IF EXISTS "Authenticated users can update leads" ON public.leads;

-- 3. Remove all direct table privileges from anon on public.leads
--    Public website enquiries submit exclusively via submit_public_enquiry(...)
REVOKE ALL ON TABLE public.leads FROM anon;

-- 4. Preserve authenticated CRM owner policy (idempotent ensure)
DROP POLICY IF EXISTS "Owners full access leads" ON public.leads;
CREATE POLICY "Owners full access leads"
  ON public.leads FOR ALL
  TO authenticated
  USING (public.is_crm_owner())
  WITH CHECK (public.is_crm_owner());

-- 5. Preserve public enquiry submission via SECURITY DEFINER RPC
GRANT EXECUTE ON FUNCTION public.submit_public_enquiry(
  TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN, TEXT, TEXT, BOOLEAN
) TO anon, authenticated, service_role;

COMMIT;

-- Verification queries (run after COMMIT)
SELECT policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'leads'
ORDER BY cmd, policyname;

SELECT grantee, privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public' AND table_name = 'leads'
ORDER BY grantee, privilege_type;
