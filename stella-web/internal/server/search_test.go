package server

import (
	"encoding/json"
	"net/http"
	"testing"

	"github.com/0xc0d/stella-web/internal/models"
)

func TestSearchAPI_WithResults(t *testing.T) {
	s, d := testServer(t)
	siteID, _ := d.InsertSite(models.Site{
		Name: "Test", Slug: "test", BaseURL: "https://test.com",
		Type: "alm", Config: "{}", Language: "en", Enabled: true,
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "EU sanctions news",
		URL: "https://test.com/eu", NormURL: "https://test.com/eu", Date: "2026-06-15",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Local weather report",
		URL: "https://test.com/weather", NormURL: "https://test.com/weather", Date: "2026-06-15",
	})

	w := authenticatedRequest(t, s, "GET", "/api/search?q=sanctions", nil)
	if w.Code != http.StatusOK {
		t.Fatalf("search with results: expected 200, got %d: %s", w.Code, w.Body.String())
	}

	var posts []models.Post
	if err := json.Unmarshal(w.Body.Bytes(), &posts); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	if len(posts) != 1 {
		t.Errorf("expected 1 result, got %d", len(posts))
	}
	if len(posts) > 0 && posts[0].Title != "EU sanctions news" {
		t.Errorf("unexpected post title: %q", posts[0].Title)
	}
}

func TestSearchAPI_NoResults(t *testing.T) {
	s, d := testServer(t)
	siteID, _ := d.InsertSite(models.Site{
		Name: "Test", Slug: "test", BaseURL: "https://test.com",
		Type: "alm", Config: "{}", Language: "en", Enabled: true,
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Some article",
		URL: "https://test.com/some", NormURL: "https://test.com/some", Date: "2026-06-15",
	})

	w := authenticatedRequest(t, s, "GET", "/api/search?q=nonexistent", nil)
	if w.Code != http.StatusOK {
		t.Fatalf("search no results: expected 200, got %d", w.Code)
	}

	var posts []models.Post
	json.Unmarshal(w.Body.Bytes(), &posts)
	if len(posts) != 0 {
		t.Errorf("expected 0 results, got %d", len(posts))
	}
}

func TestSearchAPI_EmptyQuery(t *testing.T) {
	s, _ := testServer(t)

	w := authenticatedRequest(t, s, "GET", "/api/search?q=", nil)
	// Server requires a non-empty q; empty query returns 400
	if w.Code != http.StatusBadRequest {
		t.Errorf("empty query: expected 400, got %d: %s", w.Code, w.Body.String())
	}
}

func TestSearchAPI_SpecialCharacters(t *testing.T) {
	s, d := testServer(t)
	siteID, _ := d.InsertSite(models.Site{
		Name: "Test", Slug: "test", BaseURL: "https://test.com",
		Type: "alm", Config: "{}", Language: "en", Enabled: true,
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "C++ programming guide",
		URL: "https://test.com/cpp", NormURL: "https://test.com/cpp", Date: "2026-06-15",
	})

	// Quoted phrase search — FTS5 handles double-quoted phrases; should return 200
	w := authenticatedRequest(t, s, "GET", `/api/search?q=%22hello+world%22`, nil)
	if w.Code != http.StatusOK {
		t.Errorf("quoted phrase: expected 200, got %d: %s", w.Code, w.Body.String())
	}

	// Alphanumeric safe term — no special FTS chars
	w = authenticatedRequest(t, s, "GET", `/api/search?q=programming`, nil)
	if w.Code != http.StatusOK {
		t.Errorf("safe term: expected 200, got %d: %s", w.Code, w.Body.String())
	}
}
