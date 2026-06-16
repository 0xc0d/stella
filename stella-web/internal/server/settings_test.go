package server

import (
	"encoding/json"
	"net/http"
	"testing"
)

func TestSettingsAPI_InitiallyEmpty(t *testing.T) {
	s, _ := testServer(t)

	w := authenticatedRequest(t, s, "GET", "/api/settings", nil)
	if w.Code != http.StatusOK {
		t.Fatalf("get settings: expected 200, got %d: %s", w.Code, w.Body.String())
	}

	var settings map[string]string
	if err := json.Unmarshal(w.Body.Bytes(), &settings); err != nil {
		t.Fatalf("decode settings: %v", err)
	}
	if len(settings) != 0 {
		t.Errorf("expected empty settings initially, got %v", settings)
	}
}

func TestSettingsAPI_PutAndGet(t *testing.T) {
	s, _ := testServer(t)

	// PUT with multiple settings
	w := authenticatedRequest(t, s, "PUT", "/api/settings", map[string]string{
		"theme_id":    "nord",
		"theme_mode":  "dark",
		"font_family": "JetBrains Mono",
	})
	if w.Code != http.StatusOK {
		t.Fatalf("put settings: expected 200, got %d: %s", w.Code, w.Body.String())
	}

	// GET returns what was PUT
	w = authenticatedRequest(t, s, "GET", "/api/settings", nil)
	if w.Code != http.StatusOK {
		t.Fatalf("get settings after put: expected 200, got %d", w.Code)
	}

	var settings map[string]string
	json.Unmarshal(w.Body.Bytes(), &settings)

	if settings["theme_id"] != "nord" {
		t.Errorf("expected theme_id=nord, got %q", settings["theme_id"])
	}
	if settings["theme_mode"] != "dark" {
		t.Errorf("expected theme_mode=dark, got %q", settings["theme_mode"])
	}
	if settings["font_family"] != "JetBrains Mono" {
		t.Errorf("expected font_family='JetBrains Mono', got %q", settings["font_family"])
	}
}

func TestSettingsAPI_MultiplePutsUpsert(t *testing.T) {
	s, _ := testServer(t)

	// First PUT
	authenticatedRequest(t, s, "PUT", "/api/settings", map[string]string{"theme_id": "default"})

	// Second PUT overrides
	authenticatedRequest(t, s, "PUT", "/api/settings", map[string]string{"theme_id": "dracula", "font_size": "16"})

	w := authenticatedRequest(t, s, "GET", "/api/settings", nil)
	var settings map[string]string
	json.Unmarshal(w.Body.Bytes(), &settings)

	if settings["theme_id"] != "dracula" {
		t.Errorf("expected theme_id=dracula after upsert, got %q", settings["theme_id"])
	}
	if settings["font_size"] != "16" {
		t.Errorf("expected font_size=16, got %q", settings["font_size"])
	}
}
