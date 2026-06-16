package server

import (
	"net/http"
	"testing"

	"github.com/0xc0d/stella-web/internal/models"
)

func TestScrapeSiteEndpoint(t *testing.T) {
	s, d := testServer(t)

	// Insert a site to scrape
	d.InsertSite(models.Site{
		Name: "Test Site", Slug: "test_site", BaseURL: "https://test.example.com",
		Type: "rss", Config: "{}", Language: "en", Enabled: true,
	})

	// Scrape existing site returns 202
	w := authenticatedRequest(t, s, "POST", "/api/sites/test_site/scrape", nil)
	if w.Code != http.StatusAccepted {
		t.Errorf("expected 202, got %d: %s", w.Code, w.Body.String())
	}
}

func TestScrapeSiteNotFound(t *testing.T) {
	s, _ := testServer(t)

	// Scrape nonexistent site returns 404
	w := authenticatedRequest(t, s, "POST", "/api/sites/nonexistent/scrape", nil)
	if w.Code != http.StatusNotFound {
		t.Errorf("expected 404, got %d: %s", w.Code, w.Body.String())
	}
}

func TestScrapeAllEndpoint(t *testing.T) {
	s, _ := testServer(t)

	// Scrape all returns 202 even with no sites
	w := authenticatedRequest(t, s, "POST", "/api/scrape", nil)
	if w.Code != http.StatusAccepted {
		t.Errorf("expected 202, got %d: %s", w.Code, w.Body.String())
	}
}
