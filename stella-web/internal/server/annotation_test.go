package server

import (
	"encoding/json"
	"fmt"
	"net/http"
	"testing"

	"github.com/0xc0d/stella-web/internal/models"
)

func TestAnnotationAPI(t *testing.T) {
	s, d := testServer(t)
	siteID, _ := d.InsertSite(models.Site{
		Name: "Test", Slug: "test", BaseURL: "https://test.com",
		Type: "alm", Config: "{}", Language: "en", Enabled: true,
	})
	text := "This is article text for annotation testing."
	postID, _ := d.InsertPost(models.Post{
		SiteID: siteID, Title: "Annotatable", URL: "https://test.com/ann1",
		NormURL: "https://test.com/ann1", Date: "2026-06-01", Text: &text,
	})

	// Create annotation
	w := authenticatedRequest(t, s, "POST", fmt.Sprintf("/api/posts/%d/annotations", postID), map[string]any{
		"text":         "article text",
		"start_offset": 16,
		"end_offset":   28,
		"color":        "green",
		"note":         "test note",
	})
	if w.Code != http.StatusCreated {
		t.Fatalf("create: expected 201, got %d: %s", w.Code, w.Body.String())
	}
	var created map[string]any
	json.Unmarshal(w.Body.Bytes(), &created)
	annID := int(created["id"].(float64))
	if annID == 0 {
		t.Fatal("expected non-zero annotation ID")
	}

	// List annotations for post
	w = authenticatedRequest(t, s, "GET", fmt.Sprintf("/api/posts/%d/annotations", postID), nil)
	if w.Code != http.StatusOK {
		t.Fatalf("list: expected 200, got %d", w.Code)
	}
	var anns []models.Annotation
	json.Unmarshal(w.Body.Bytes(), &anns)
	if len(anns) != 1 {
		t.Fatalf("expected 1 annotation, got %d", len(anns))
	}
	if anns[0].Color != "green" {
		t.Errorf("expected color green, got %q", anns[0].Color)
	}

	// Update annotation
	w = authenticatedRequest(t, s, "PATCH", fmt.Sprintf("/api/annotations/%d", annID), map[string]any{
		"note":  "updated note",
		"color": "purple",
	})
	if w.Code != http.StatusOK {
		t.Fatalf("update: expected 200, got %d: %s", w.Code, w.Body.String())
	}

	// Verify update
	w = authenticatedRequest(t, s, "GET", fmt.Sprintf("/api/posts/%d/annotations", postID), nil)
	json.Unmarshal(w.Body.Bytes(), &anns)
	if anns[0].Color != "purple" {
		t.Errorf("color not updated: %q", anns[0].Color)
	}
	if anns[0].Note == nil || *anns[0].Note != "updated note" {
		t.Errorf("note not updated")
	}

	// List annotated posts
	w = authenticatedRequest(t, s, "GET", "/api/annotations", nil)
	if w.Code != http.StatusOK {
		t.Fatalf("annotated posts: expected 200, got %d", w.Code)
	}
	var summaries []models.AnnotatedPostSummary
	json.Unmarshal(w.Body.Bytes(), &summaries)
	if len(summaries) != 1 {
		t.Fatalf("expected 1 annotated post, got %d", len(summaries))
	}
	if summaries[0].AnnotationCount != 1 {
		t.Errorf("expected count 1, got %d", summaries[0].AnnotationCount)
	}

	// Delete annotation
	w = authenticatedRequest(t, s, "DELETE", fmt.Sprintf("/api/annotations/%d", annID), nil)
	if w.Code != http.StatusOK {
		t.Fatalf("delete: expected 200, got %d", w.Code)
	}

	// Verify deleted
	w = authenticatedRequest(t, s, "GET", fmt.Sprintf("/api/posts/%d/annotations", postID), nil)
	json.Unmarshal(w.Body.Bytes(), &anns)
	if len(anns) != 0 {
		t.Errorf("expected 0 annotations after delete, got %d", len(anns))
	}
}

func TestAnnotationDefaultColor(t *testing.T) {
	s, d := testServer(t)
	siteID, _ := d.InsertSite(models.Site{
		Name: "Test", Slug: "test", BaseURL: "https://test.com",
		Type: "alm", Config: "{}", Language: "en", Enabled: true,
	})
	text := "Some text here"
	postID, _ := d.InsertPost(models.Post{
		SiteID: siteID, Title: "T", URL: "https://test.com/dc",
		NormURL: "https://test.com/dc", Date: "2026-06-01", Text: &text,
	})

	// Create without explicit color
	w := authenticatedRequest(t, s, "POST", fmt.Sprintf("/api/posts/%d/annotations", postID), map[string]any{
		"text":         "Some",
		"start_offset": 0,
		"end_offset":   4,
	})
	if w.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", w.Code, w.Body.String())
	}

	w = authenticatedRequest(t, s, "GET", fmt.Sprintf("/api/posts/%d/annotations", postID), nil)
	var anns []models.Annotation
	json.Unmarshal(w.Body.Bytes(), &anns)
	if anns[0].Color != "yellow" {
		t.Errorf("expected default color yellow, got %q", anns[0].Color)
	}
}

func TestAnnotationRequiresText(t *testing.T) {
	s, d := testServer(t)
	siteID, _ := d.InsertSite(models.Site{
		Name: "Test", Slug: "test", BaseURL: "https://test.com",
		Type: "alm", Config: "{}", Language: "en", Enabled: true,
	})
	text := "text"
	postID, _ := d.InsertPost(models.Post{
		SiteID: siteID, Title: "T", URL: "https://test.com/rt",
		NormURL: "https://test.com/rt", Date: "2026-06-01", Text: &text,
	})

	w := authenticatedRequest(t, s, "POST", fmt.Sprintf("/api/posts/%d/annotations", postID), map[string]any{
		"start_offset": 0,
		"end_offset":   4,
	})
	if w.Code != http.StatusBadRequest {
		t.Errorf("expected 400 for empty text, got %d", w.Code)
	}
}
