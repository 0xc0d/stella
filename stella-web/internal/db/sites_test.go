package db

import (
	"testing"

	"github.com/0xc0d/stella-web/internal/models"
)

func testDB(t *testing.T) *DB {
	t.Helper()
	d, err := Open(t.TempDir() + "/test.db")
	if err != nil {
		t.Fatalf("open test db: %v", err)
	}
	t.Cleanup(func() { d.Close() })
	return d
}

func TestInsertAndListSites(t *testing.T) {
	d := testDB(t)
	site := models.Site{
		Name:     "RRN",
		Slug:     "rrn_com_tr",
		BaseURL:  "https://rrn.com.tr",
		Type:     "newsflow",
		Config:   `{"lang":"en"}`,
		Language: "tr",
		Enabled:  true,
	}
	id, err := d.InsertSite(site)
	if err != nil {
		t.Fatalf("InsertSite: %v", err)
	}
	if id < 1 {
		t.Fatalf("expected id >= 1, got %d", id)
	}

	sites, err := d.ListSites()
	if err != nil {
		t.Fatalf("ListSites: %v", err)
	}
	if len(sites) != 1 {
		t.Fatalf("expected 1 site, got %d", len(sites))
	}
	if sites[0].Name != "RRN" {
		t.Errorf("expected name RRN, got %s", sites[0].Name)
	}
}
