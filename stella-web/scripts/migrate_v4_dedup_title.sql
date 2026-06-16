-- Migration v4: deduplicate posts with same site_id+title, add unique index
-- Run: sqlite3 stella.db < scripts/migrate_v4_dedup_title.sql

DELETE FROM posts WHERE id NOT IN (
  SELECT MIN(id) FROM posts GROUP BY site_id, title
);

DELETE FROM posts_fts WHERE rowid NOT IN (SELECT id FROM posts);

CREATE UNIQUE INDEX IF NOT EXISTS idx_posts_site_title ON posts(site_id, title);

UPDATE schema_version SET version = 4 WHERE version < 4;
