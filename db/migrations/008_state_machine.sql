-- ============================================================
-- Migration 008: State Machine + Publish Loop Enhancements
-- ============================================================
-- Adds pending_approval status, idempotency_key, external publish
-- fields, and pgvector for semantic memory.
-- ============================================================

-- 1. Add new status values to social_posts (convert to varchar if needed)
DO $$
BEGIN
  -- Try adding the column constraints; if status is a varchar/text just add check
  BEGIN
    ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS idempotency_key text UNIQUE;
  EXCEPTION WHEN duplicate_column THEN NULL;
  END;

  BEGIN
    ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS external_post_id text;
  EXCEPTION WHEN duplicate_column THEN NULL;
  END;

  BEGIN
    ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS published_at timestamptz;
  EXCEPTION WHEN duplicate_column THEN NULL;
  END;

  BEGIN
    ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS failed_reason text;
  EXCEPTION WHEN duplicate_column THEN NULL;
  END;

  BEGIN
    ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS approved_by text;
  EXCEPTION WHEN duplicate_column THEN NULL;
  END;

  BEGIN
    ALTER TABLE social_posts ADD COLUMN IF NOT EXISTS approved_at timestamptz;
  EXCEPTION WHEN duplicate_column THEN NULL;
  END;
END
$$;

-- 2. Update status column to allow all state machine values
-- If status is text/varchar, add a check constraint
DO $$
DECLARE
  col_type text;
BEGIN
  SELECT data_type INTO col_type
  FROM information_schema.columns
  WHERE table_name = 'social_posts' AND column_name = 'status';

  IF col_type IN ('text', 'character varying', 'USER-DEFINED') THEN
    -- Drop old check constraint if exists, add new one
    BEGIN
      ALTER TABLE social_posts DROP CONSTRAINT IF EXISTS social_posts_status_check;
    EXCEPTION WHEN undefined_object THEN NULL;
    END;

    BEGIN
      ALTER TABLE social_posts
        ADD CONSTRAINT social_posts_status_check
        CHECK (status IN ('draft','pending_approval','approved','scheduled','published','failed'));
    EXCEPTION WHEN duplicate_object THEN NULL;
    END;
  END IF;
END
$$;

-- 3. Enable pgvector extension for semantic memory (if available)
CREATE EXTENSION IF NOT EXISTS vector;

-- 4. Ensure memory_entries table exists and add vector embedding column
CREATE TABLE IF NOT EXISTS memory_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT '',
  content text NOT NULL,
  source text,
  metadata jsonb DEFAULT '{}'::jsonb,
  deleted_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS memory_entries_org_idx
  ON memory_entries(organization_id, created_at DESC);

ALTER TABLE memory_entries
  ADD COLUMN IF NOT EXISTS embedding vector(768);

-- Index for fast cosine similarity search
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'vector') THEN
    BEGIN
      CREATE INDEX IF NOT EXISTS memory_entries_embedding_idx
        ON memory_entries
        USING ivfflat (embedding vector_cosine_ops)
        WITH (lists = 50);
    EXCEPTION WHEN undefined_object THEN NULL;
    WHEN others THEN NULL;
    END;
  END IF;
END
$$;

-- 5. Add indexes for state machine queries
CREATE INDEX IF NOT EXISTS social_posts_status_idx
  ON social_posts (organization_id, status);

CREATE INDEX IF NOT EXISTS social_posts_scheduled_idx
  ON social_posts (scheduled_for)
  WHERE status = 'scheduled';

-- 6. Outbox enhancements: add run_at column if missing
ALTER TABLE outbox_jobs
  ADD COLUMN IF NOT EXISTS run_at timestamptz DEFAULT now();

CREATE INDEX IF NOT EXISTS outbox_jobs_run_at_idx
  ON outbox_jobs (run_at)
  WHERE status = 'pending';

