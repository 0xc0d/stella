-- Migration v3: Add annotation index for performance
-- Run this on existing stella.db databases that were created before this update.
-- The annotations table already exists from the initial schema (migration v0).
-- This migration only adds the missing index.
--
-- Usage:
--   sqlite3 stella.db < scripts/migrate_v3_annotations_index.sql
--
-- Safe to run multiple times (IF NOT EXISTS).

CREATE INDEX IF NOT EXISTS idx_annotations_post_id ON annotations(post_id);

-- Update schema version so the app migration doesn't try to re-run
UPDATE schema_version SET version = 3 WHERE version < 3;
