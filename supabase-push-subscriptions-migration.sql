-- Persistent Web Push Subscriptions for Pathway CRM (Laptop + Mobile)
-- Safe, idempotent migration: run once in Supabase SQL Editor.

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  device_label text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id
  ON public.push_subscriptions(user_id);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

-- Block anonymous / public access completely
REVOKE ALL ON public.push_subscriptions FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;

-- Authorized CRM owners (Super Admin / Admin) can manage & dispatch push alerts
DROP POLICY IF EXISTS "push_subs_owner_select" ON public.push_subscriptions;
CREATE POLICY "push_subs_owner_select"
  ON public.push_subscriptions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE (p.auth_user_id = auth.uid() OR p.id = auth.uid())
        AND p.role IN ('Super Admin', 'Admin')
    )
  );

DROP POLICY IF EXISTS "push_subs_owner_insert" ON public.push_subscriptions;
CREATE POLICY "push_subs_owner_insert"
  ON public.push_subscriptions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE (p.auth_user_id = auth.uid() OR p.id = auth.uid())
        AND p.role IN ('Super Admin', 'Admin')
    )
  );

DROP POLICY IF EXISTS "push_subs_owner_update" ON public.push_subscriptions;
CREATE POLICY "push_subs_owner_update"
  ON public.push_subscriptions
  FOR UPDATE
  TO authenticated
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE (p.auth_user_id = auth.uid() OR p.id = auth.uid())
        AND p.role IN ('Super Admin', 'Admin')
    )
  )
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE (p.auth_user_id = auth.uid() OR p.id = auth.uid())
        AND p.role IN ('Super Admin', 'Admin')
    )
  );

DROP POLICY IF EXISTS "push_subs_owner_delete" ON public.push_subscriptions;
CREATE POLICY "push_subs_owner_delete"
  ON public.push_subscriptions
  FOR DELETE
  TO authenticated
  USING (
    (user_id = auth.uid() OR EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE (p.auth_user_id = auth.uid() OR p.id = auth.uid())
        AND p.role IN ('Super Admin', 'Admin')
    ))
  );
