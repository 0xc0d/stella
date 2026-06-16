package db

import (
	"os"
	"testing"
)

func TestOpenAndMigrate(t *testing.T) {
	path := t.TempDir() + "/test.db"
	d, err := Open(path)
	if err != nil {
		t.Fatalf("Open: %v", err)
	}
	defer d.Close()

	tables := []string{"sites", "posts", "tags", "post_tags", "annotations",
		"clippings", "saved_filters", "settings"}
	for _, tbl := range tables {
		var name string
		err := d.db.QueryRow(
			"SELECT name FROM sqlite_master WHERE type='table' AND name=?", tbl,
		).Scan(&name)
		if err != nil {
			t.Errorf("table %q not found: %v", tbl, err)
		}
	}

	var ftsName string
	err = d.db.QueryRow(
		"SELECT name FROM sqlite_master WHERE type='table' AND name='posts_fts'",
	).Scan(&ftsName)
	if err != nil {
		t.Errorf("FTS5 table posts_fts not found: %v", err)
	}
}

func TestOpenIdempotent(t *testing.T) {
	path := t.TempDir() + "/test.db"
	d1, err := Open(path)
	if err != nil {
		t.Fatalf("first Open: %v", err)
	}
	d1.Close()

	d2, err := Open(path)
	if err != nil {
		t.Fatalf("second Open: %v", err)
	}
	d2.Close()
}

func TestMain(m *testing.M) {
	os.Exit(m.Run())
}
