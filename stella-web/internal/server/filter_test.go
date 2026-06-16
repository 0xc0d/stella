package server

import (
	"encoding/json"
	"fmt"
	"net/http"
	"testing"

	"github.com/0xc0d/stella-web/internal/models"
)

func TestFilterAPI_SaveAndList(t *testing.T) {
	s, _ := testServer(t)

	// POST a named filter
	w := authenticatedRequest(t, s, "POST", "/api/filters", map[string]any{
		"name":       "EU News",
		"spec":       map[string]any{"title_words": []string{"EU"}, "title_mode": "any"},
		"is_history": false,
	})
	if w.Code != http.StatusCreated {
		t.Fatalf("save filter: expected 201, got %d: %s", w.Code, w.Body.String())
	}

	// GET all filters
	w = authenticatedRequest(t, s, "GET", "/api/filters", nil)
	if w.Code != http.StatusOK {
		t.Fatalf("list filters: expected 200, got %d", w.Code)
	}

	var filters []models.SavedFilter
	if err := json.Unmarshal(w.Body.Bytes(), &filters); err != nil {
		t.Fatalf("decode filters: %v", err)
	}
	if len(filters) != 1 {
		t.Fatalf("expected 1 filter, got %d", len(filters))
	}
	if filters[0].Name != "EU News" {
		t.Errorf("expected name 'EU News', got %q", filters[0].Name)
	}
}

func TestFilterAPI_Delete(t *testing.T) {
	s, _ := testServer(t)

	// Create a filter
	w := authenticatedRequest(t, s, "POST", "/api/filters", map[string]any{
		"name": "Temp", "spec": map[string]any{}, "is_history": false,
	})
	if w.Code != http.StatusCreated {
		t.Fatalf("create filter: expected 201, got %d", w.Code)
	}

	var created models.SavedFilter
	json.Unmarshal(w.Body.Bytes(), &created)

	// DELETE by id
	w = authenticatedRequest(t, s, "DELETE", fmt.Sprintf("/api/filters/%d", created.ID), nil)
	if w.Code != http.StatusOK {
		t.Fatalf("delete filter: expected 200, got %d: %s", w.Code, w.Body.String())
	}

	// Verify it's gone
	w = authenticatedRequest(t, s, "GET", "/api/filters", nil)
	var filters []models.SavedFilter
	json.Unmarshal(w.Body.Bytes(), &filters)
	for _, f := range filters {
		if f.ID == created.ID {
			t.Error("deleted filter still present in list")
		}
	}
}

func TestFilterAPI_HistoryCap(t *testing.T) {
	s, _ := testServer(t)

	// Save 12 history filters
	for i := 0; i < 12; i++ {
		w := authenticatedRequest(t, s, "POST", "/api/filters", map[string]any{
			"name":       "",
			"spec":       map[string]any{},
			"is_history": true,
		})
		if w.Code != http.StatusCreated {
			t.Fatalf("save history filter %d: expected 201, got %d: %s", i, w.Code, w.Body.String())
		}
	}

	w := authenticatedRequest(t, s, "GET", "/api/filters", nil)
	var filters []models.SavedFilter
	json.Unmarshal(w.Body.Bytes(), &filters)

	historyCount := 0
	for _, f := range filters {
		if f.IsHistory {
			historyCount++
		}
	}
	if historyCount > 10 {
		t.Errorf("expected history cap of 10, got %d history filters", historyCount)
	}
}
