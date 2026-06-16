package db

import (
	"testing"

	"github.com/0xc0d/stella-web/internal/models"
)

func TestSearchPosts(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)

	d.InsertPost(models.Post{
		SiteID: siteID, Title: "EU sanctions against Russia",
		URL: "https://test.com/eu-sanctions", NormURL: "https://test.com/eu-sanctions",
		Date: "2026-06-15",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Local weather report",
		URL: "https://test.com/weather", NormURL: "https://test.com/weather",
		Date: "2026-06-15",
	})

	results, err := d.SearchPosts("sanctions", 10)
	if err != nil {
		t.Fatalf("SearchPosts: %v", err)
	}
	if len(results) != 1 {
		t.Errorf("expected 1 result, got %d", len(results))
	}
	if len(results) > 0 && results[0].Title != "EU sanctions against Russia" {
		t.Errorf("unexpected title: %q", results[0].Title)
	}
}

func TestSearchNoResults(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)

	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Test article",
		URL: "https://test.com/test", NormURL: "https://test.com/test",
		Date: "2026-06-15",
	})

	results, err := d.SearchPosts("nonexistent", 10)
	if err != nil {
		t.Fatalf("SearchPosts: %v", err)
	}
	if len(results) != 0 {
		t.Errorf("expected 0 results, got %d", len(results))
	}
}
