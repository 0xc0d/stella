package db

import "fmt"

var migrations = []string{
	`CREATE TABLE IF NOT EXISTS sites (
		id          INTEGER PRIMARY KEY,
		name        TEXT NOT NULL,
		slug        TEXT NOT NULL UNIQUE,
		base_url    TEXT NOT NULL,
		type        TEXT NOT NULL,
		config      TEXT NOT NULL DEFAULT '{}',
		language    TEXT NOT NULL DEFAULT 'auto',
		enabled     INTEGER NOT NULL DEFAULT 1,
		created_at  TEXT NOT NULL DEFAULT (datetime('now'))
	);

	CREATE TABLE IF NOT EXISTS posts (
		id               INTEGER PRIMARY KEY,
		site_id          INTEGER NOT NULL REFERENCES sites(id),
		title            TEXT NOT NULL,
		title_translated TEXT,
		url              TEXT NOT NULL,
		norm_url         TEXT NOT NULL,
		date             TEXT NOT NULL,
		text             TEXT,
		text_translated  TEXT,
		language         TEXT,
		is_read          INTEGER NOT NULL DEFAULT 0,
		is_bookmarked    INTEGER NOT NULL DEFAULT 0,
		created_at       TEXT NOT NULL DEFAULT (datetime('now')),
		UNIQUE(norm_url)
	);

	CREATE TABLE IF NOT EXISTS tags (
		id   INTEGER PRIMARY KEY,
		name TEXT NOT NULL UNIQUE
	);

	CREATE TABLE IF NOT EXISTS post_tags (
		post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
		tag_id  INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
		PRIMARY KEY (post_id, tag_id)
	);

	CREATE TABLE IF NOT EXISTS annotations (
		id           INTEGER PRIMARY KEY,
		post_id      INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
		text         TEXT NOT NULL,
		note         TEXT,
		start_offset INTEGER,
		end_offset   INTEGER,
		color        TEXT DEFAULT 'yellow',
		created_at   TEXT NOT NULL DEFAULT (datetime('now'))
	);

	CREATE TABLE IF NOT EXISTS clippings (
		id         INTEGER PRIMARY KEY,
		post_id    INTEGER REFERENCES posts(id) ON DELETE SET NULL,
		topic      TEXT NOT NULL,
		text       TEXT NOT NULL,
		note       TEXT,
		created_at TEXT NOT NULL DEFAULT (datetime('now'))
	);

	CREATE TABLE IF NOT EXISTS saved_filters (
		id         INTEGER PRIMARY KEY,
		name       TEXT NOT NULL,
		spec       TEXT NOT NULL,
		is_history INTEGER NOT NULL DEFAULT 0,
		created_at TEXT NOT NULL DEFAULT (datetime('now'))
	);

	CREATE TABLE IF NOT EXISTS settings (
		key   TEXT PRIMARY KEY,
		value TEXT NOT NULL
	);

	CREATE VIRTUAL TABLE IF NOT EXISTS posts_fts USING fts5(
		title, title_translated, text, text_translated,
		content=posts, content_rowid=id
	);

	CREATE INDEX IF NOT EXISTS idx_posts_site_id ON posts(site_id);
	CREATE INDEX IF NOT EXISTS idx_posts_date ON posts(date DESC);
	CREATE INDEX IF NOT EXISTS idx_posts_is_bookmarked ON posts(is_bookmarked) WHERE is_bookmarked = 1;
	CREATE INDEX IF NOT EXISTS idx_post_tags_tag_id ON post_tags(tag_id);

	CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL);
	INSERT INTO schema_version (version) VALUES (0);`,

	`ALTER TABLE sites ADD COLUMN last_error TEXT NOT NULL DEFAULT '';
	 ALTER TABLE sites ADD COLUMN last_scraped TEXT NOT NULL DEFAULT '';`,

	`CREATE TABLE IF NOT EXISTS sessions (
		token      TEXT PRIMARY KEY,
		expires_at TEXT NOT NULL
	);`,

	`CREATE INDEX IF NOT EXISTS idx_annotations_post_id ON annotations(post_id);`,

	`DELETE FROM posts WHERE id NOT IN (
	   SELECT MIN(id) FROM posts GROUP BY site_id, title
	 );
	 DELETE FROM posts_fts WHERE rowid NOT IN (SELECT id FROM posts);
	 CREATE UNIQUE INDEX IF NOT EXISTS idx_posts_site_title ON posts(site_id, title);`,
}

func (d *DB) migrate() error {
	var version int
	err := d.db.QueryRow("SELECT version FROM schema_version LIMIT 1").Scan(&version)
	if err != nil {
		version = -1
	}

	for i := version + 1; i < len(migrations); i++ {
		if _, err := d.db.Exec(migrations[i]); err != nil {
			return fmt.Errorf("migration %d: %w", i, err)
		}
		if i > 0 {
			if _, err := d.db.Exec("UPDATE schema_version SET version = ?", i); err != nil {
				return fmt.Errorf("update schema_version: %w", err)
			}
		}
	}
	return nil
}
