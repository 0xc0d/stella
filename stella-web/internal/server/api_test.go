package server

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/0xc0d/stella-web/internal/models"
)

func authenticatedRequest(t *testing.T, s *Server, method, path string, body any) *httptest.ResponseRecorder {
	t.Helper()
	// Login first
	loginBody, _ := json.Marshal(map[string]any{"password": "testpass"})
	loginReq := httptest.NewRequest("POST", "/api/auth/login", bytes.NewReader(loginBody))
	loginW := httptest.NewRecorder()
	s.ServeHTTP(loginW, loginReq)

	var sessionCookie *http.Cookie
	for _, c := range loginW.Result().Cookies() {
		if c.Name == "stella_session" {
			sessionCookie = c
			break
		}
	}
	if sessionCookie == nil {
		t.Fatal("no session cookie")
	}

	var reqBody *bytes.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		reqBody = bytes.NewReader(b)
	} else {
		reqBody = bytes.NewReader(nil)
	}

	req := httptest.NewRequest(method, path, reqBody)
	req.AddCookie(sessionCookie)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	w := httptest.NewRecorder()
	s.ServeHTTP(w, req)
	return w
}

func TestListSitesAPI(t *testing.T) {
	s, d := testServer(t)
	d.InsertSite(models.Site{
		Name: "Test Site", Slug: "test_site", BaseURL: "https://test.com",
		Type: "alm", Config: "{}", Language: "en", Enabled: true,
	})

	w := authenticatedRequest(t, s, "GET", "/api/sites", nil)
	if w.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", w.Code, w.Body.String())
	}

	var sites []models.Site
	json.Unmarshal(w.Body.Bytes(), &sites)
	if len(sites) != 1 {
		t.Errorf("expected 1 site, got %d", len(sites))
	}
	if sites[0].Name != "Test Site" {
		t.Errorf("expected 'Test Site', got %q", sites[0].Name)
	}
}

func TestPostsCRUDAPI(t *testing.T) {
	s, d := testServer(t)
	siteID, _ := d.InsertSite(models.Site{
		Name: "Test", Slug: "test", BaseURL: "https://test.com",
		Type: "alm", Config: "{}", Language: "en", Enabled: true,
	})
	postID, _ := d.InsertPost(models.Post{
		SiteID: siteID, Title: "Article One", URL: "https://test.com/1",
		NormURL: "https://test.com/1", Date: "2026-06-15",
	})

	// List posts
	w := authenticatedRequest(t, s, "GET", "/api/posts?limit=10", nil)
	if w.Code != http.StatusOK {
		t.Fatalf("list posts: expected 200, got %d", w.Code)
	}
	var result models.PostListResult
	json.Unmarshal(w.Body.Bytes(), &result)
	if result.Total != 1 {
		t.Errorf("expected total 1, got %d", result.Total)
	}

	// Get single post
	w = authenticatedRequest(t, s, "GET", "/api/posts/"+itoa(postID), nil)
	if w.Code != http.StatusOK {
		t.Fatalf("get post: expected 200, got %d", w.Code)
	}

	// Update post (mark read + bookmark)
	w = authenticatedRequest(t, s, "PATCH", "/api/posts/"+itoa(postID),
		map[string]any{"is_read": true, "is_bookmarked": true})
	if w.Code != http.StatusOK {
		t.Fatalf("update post: expected 200, got %d", w.Code)
	}

	// Verify updates
	w = authenticatedRequest(t, s, "GET", "/api/posts/"+itoa(postID), nil)
	var post models.Post
	json.Unmarshal(w.Body.Bytes(), &post)
	if !post.IsRead {
		t.Error("expected is_read=true")
	}
	if !post.IsBookmarked {
		t.Error("expected is_bookmarked=true")
	}

	// Filter bookmarked
	w = authenticatedRequest(t, s, "GET", "/api/posts?bookmarked=true", nil)
	json.Unmarshal(w.Body.Bytes(), &result)
	if result.Total != 1 {
		t.Errorf("bookmarked filter: expected 1, got %d", result.Total)
	}
}

func TestTagsAPI(t *testing.T) {
	s, d := testServer(t)
	siteID, _ := d.InsertSite(models.Site{
		Name: "Test", Slug: "test", BaseURL: "https://test.com",
		Type: "alm", Config: "{}", Language: "en", Enabled: true,
	})
	postID, _ := d.InsertPost(models.Post{
		SiteID: siteID, Title: "Test", URL: "https://test.com/1",
		NormURL: "https://test.com/1", Date: "2026-01-01",
	})

	// Create tag
	w := authenticatedRequest(t, s, "POST", "/api/tags", map[string]string{"name": "politics"})
	if w.Code != http.StatusCreated {
		t.Fatalf("create tag: expected 201, got %d: %s", w.Code, w.Body.String())
	}
	var tagResp map[string]any
	json.Unmarshal(w.Body.Bytes(), &tagResp)
	tagID := int64(tagResp["id"].(float64))

	// List tags
	w = authenticatedRequest(t, s, "GET", "/api/tags", nil)
	if w.Code != http.StatusOK {
		t.Fatalf("list tags: expected 200, got %d", w.Code)
	}

	// Set post tags
	w = authenticatedRequest(t, s, "POST", "/api/posts/"+itoa(postID)+"/tags",
		map[string]any{"tag_ids": []int64{tagID}})
	if w.Code != http.StatusOK {
		t.Fatalf("set post tags: expected 200, got %d", w.Code)
	}

	// Verify post has tags
	w = authenticatedRequest(t, s, "GET", "/api/posts/"+itoa(postID), nil)
	var post models.Post
	json.Unmarshal(w.Body.Bytes(), &post)
	if len(post.Tags) != 1 || post.Tags[0] != "politics" {
		t.Errorf("expected tags [politics], got %v", post.Tags)
	}

	// Filter by tag
	w = authenticatedRequest(t, s, "GET", "/api/posts?tag=politics", nil)
	var result models.PostListResult
	json.Unmarshal(w.Body.Bytes(), &result)
	if result.Total != 1 {
		t.Errorf("tag filter: expected 1, got %d", result.Total)
	}

	// Delete tag
	w = authenticatedRequest(t, s, "DELETE", "/api/tags/"+itoa(tagID), nil)
	if w.Code != http.StatusOK {
		t.Fatalf("delete tag: expected 200, got %d", w.Code)
	}
}

func TestFiltersAPI(t *testing.T) {
	s, _ := testServer(t)

	// Save filter
	w := authenticatedRequest(t, s, "POST", "/api/filters",
		map[string]any{
			"name":       "EU News",
			"spec":       map[string]any{"title_words": []string{"EU"}, "title_mode": "any"},
			"is_history": false,
		})
	if w.Code != http.StatusCreated {
		t.Fatalf("save filter: expected 201, got %d: %s", w.Code, w.Body.String())
	}

	// List filters
	w = authenticatedRequest(t, s, "GET", "/api/filters", nil)
	if w.Code != http.StatusOK {
		t.Fatalf("list filters: expected 200, got %d", w.Code)
	}
	var filters []models.SavedFilter
	json.Unmarshal(w.Body.Bytes(), &filters)
	if len(filters) != 1 {
		t.Errorf("expected 1 filter, got %d", len(filters))
	}
}

func TestSettingsAPI(t *testing.T) {
	s, _ := testServer(t)

	// Update settings
	w := authenticatedRequest(t, s, "PUT", "/api/settings",
		map[string]string{"theme": "dark", "font_size": "18"})
	if w.Code != http.StatusOK {
		t.Fatalf("update settings: expected 200, got %d", w.Code)
	}

	// Get settings
	w = authenticatedRequest(t, s, "GET", "/api/settings", nil)
	if w.Code != http.StatusOK {
		t.Fatalf("get settings: expected 200, got %d", w.Code)
	}
	var settings map[string]string
	json.Unmarshal(w.Body.Bytes(), &settings)
	if settings["theme"] != "dark" {
		t.Errorf("expected theme=dark, got %q", settings["theme"])
	}
	if settings["font_size"] != "18" {
		t.Errorf("expected font_size=18, got %q", settings["font_size"])
	}
}

func TestBulkUpdateAPI(t *testing.T) {
	s, d := testServer(t)
	siteID, _ := d.InsertSite(models.Site{
		Name: "Test", Slug: "test", BaseURL: "https://test.com",
		Type: "alm", Config: "{}", Language: "en", Enabled: true,
	})
	id1, _ := d.InsertPost(models.Post{
		SiteID: siteID, Title: "A", URL: "https://test.com/a",
		NormURL: "https://test.com/a", Date: "2026-01-01",
	})
	id2, _ := d.InsertPost(models.Post{
		SiteID: siteID, Title: "B", URL: "https://test.com/b",
		NormURL: "https://test.com/b", Date: "2026-01-01",
	})

	// Bulk mark read
	w := authenticatedRequest(t, s, "POST", "/api/posts/bulk",
		map[string]any{"ids": []int64{id1, id2}, "is_read": true})
	if w.Code != http.StatusOK {
		t.Fatalf("bulk update: expected 200, got %d", w.Code)
	}

	// Verify both are read
	post1, _ := d.GetPost(id1)
	post2, _ := d.GetPost(id2)
	if !post1.IsRead || !post2.IsRead {
		t.Error("expected both posts is_read=true")
	}
}

func TestUnauthenticatedAccess(t *testing.T) {
	s, _ := testServer(t)

	endpoints := []struct {
		method string
		path   string
	}{
		{"GET", "/api/sites"},
		{"GET", "/api/posts"},
		{"GET", "/api/posts/1"},
		{"GET", "/api/tags"},
		{"GET", "/api/settings"},
		{"GET", "/api/filters"},
		{"GET", "/api/search?q=test"},
	}

	for _, ep := range endpoints {
		req := httptest.NewRequest(ep.method, ep.path, nil)
		w := httptest.NewRecorder()
		s.ServeHTTP(w, req)
		if w.Code != http.StatusUnauthorized {
			t.Errorf("%s %s: expected 401, got %d", ep.method, ep.path, w.Code)
		}
	}
}

func itoa(n int64) string {
	return fmt.Sprintf("%d", n)
}
