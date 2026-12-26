-- ==============================================================================
-- ROLLBACK FOR PATHWAY PUBLIC.LEADS SECURITY REMEDIATION
-- Warning: Restoring anon table grants or read policy re-exposes PII.
-- Only use if an unexpected dependency requires temporary diagnostics.
-- ==============================================================================

BEGIN;

GRANT SELECT, INSERT ON TABLE public.leads TO anon;

-- Re-creates only if deliberately reverting to prior diagnostic state:
-- CREATE POLICY "Anon read for demo leads"
--   ON public.leads FOR SELECT
--   TO public
--   USING (true);

COMMIT;
