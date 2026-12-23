-- ==============================================================================
-- PATHWAY LOCAL VAULT + FULL SUPABASE SYNC MIGRATION (IDEMPOTENT)
-- Run this in Supabase SQL Editor if your project already ran an earlier schema.
-- Zero cloud file storage required: only lightweight metadata is stored here.
-- ==============================================================================

-- 1. Extend documents table for Laptop Local Vault metadata
ALTER TABLE documents ALTER COLUMN file_url DROP NOT NULL;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS mime_type TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS storage_mode TEXT DEFAULT 'local_vault';
ALTER TABLE documents ADD COLUMN IF NOT EXISTS vault_id TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS vault_label TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS local_relative_path TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS file_hash_sha256 TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS pending_local_delete BOOLEAN DEFAULT false;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS notes TEXT;

ALTER TABLE documents DROP CONSTRAINT IF EXISTS documents_storage_mode_check;
ALTER TABLE documents ADD CONSTRAINT documents_storage_mode_check
  CHECK (storage_mode IN ('local_vault', 'requested'));

ALTER TABLE documents DROP CONSTRAINT IF EXISTS documents_status_check;
ALTER TABLE documents ADD CONSTRAINT documents_status_check
  CHECK (status IN ('requested', 'approved', 'under_review', 'rejected', 'expired'));

-- 2. Vault devices registry (tracks which laptop holds local files)
CREATE TABLE IF NOT EXISTS vault_devices (
  vault_id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  owner_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  last_connected_at TIMESTAMPTZ DEFAULT NOW(),
  total_files INTEGER DEFAULT 0,
  total_size_kb BIGINT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE vault_devices ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated full access vault_devices" ON vault_devices;
CREATE POLICY "Authenticated full access vault_devices"
  ON vault_devices FOR ALL
  USING (auth.role() = 'authenticated');

-- Tighten documents so unauthenticated anon users cannot read KYC metadata
DROP POLICY IF EXISTS "Anon read for demo documents" ON documents;

-- 3. Extend destinations / universities / services / success_stories for live Website + CRM sync
ALTER TABLE destinations ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE destinations ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE destinations ADD COLUMN IF NOT EXISTS universities_count INTEGER DEFAULT 0;
ALTER TABLE destinations ADD COLUMN IF NOT EXISTS scholarships TEXT;
ALTER TABLE destinations ADD COLUMN IF NOT EXISTS important_deadlines TEXT;

ALTER TABLE universities ADD COLUMN IF NOT EXISTS intakes TEXT[];
ALTER TABLE universities ADD COLUMN IF NOT EXISTS deadline TEXT;
ALTER TABLE universities ADD COLUMN IF NOT EXISTS entry_requirements TEXT;
ALTER TABLE universities ADD COLUMN IF NOT EXISTS english_requirements TEXT;

ALTER TABLE services ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE services ADD COLUMN IF NOT EXISTS order_num INTEGER DEFAULT 1;
ALTER TABLE services ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

ALTER TABLE success_stories ADD COLUMN IF NOT EXISTS display_order INTEGER DEFAULT 1;

-- 4. Enable Realtime across CRM & Local Vault tables
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE documents; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE vault_devices; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE students; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE applications; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE tasks; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE appointments; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE payments; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE audit_logs; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE destinations; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE universities; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE services; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE faqs; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE success_stories; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
