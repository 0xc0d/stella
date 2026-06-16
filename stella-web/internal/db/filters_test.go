package db

import (
	"testing"

	"github.com/0xc0d/stella-web/internal/models"
)

func TestFiltersCRUD(t *testing.T) {
	d := testDB(t)

	spec := models.FilterSpec{
		TitleWords: []string{"EU", "sanctions"},
		TitleMode:  "any",
	}
	id, err := d.SaveFilter("EU News", spec, false)
	if err != nil {
		t.Fatalf("SaveFilter: %v", err)
	}

	filters, err := d.ListFilters()
	if err != nil {
		t.Fatalf("ListFilters: %v", err)
	}
	if len(filters) != 1 {
		t.Fatalf("expected 1 filter, got %d", len(filters))
	}
	if filters[0].Name != "EU News" {
		t.Errorf("expected name 'EU News', got %q", filters[0].Name)
	}
	if len(filters[0].Spec.TitleWords) != 2 {
		t.Errorf("expected 2 title words, got %d", len(filters[0].Spec.TitleWords))
	}

	err = d.DeleteFilter(id)
	if err != nil {
		t.Fatalf("DeleteFilter: %v", err)
	}
	filters, _ = d.ListFilters()
	if len(filters) != 0 {
		t.Errorf("expected 0 after delete, got %d", len(filters))
	}
}

func TestFilterHistoryCap(t *testing.T) {
	d := testDB(t)

	// Insert 12 history entries — should cap at 10
	for i := 0; i < 12; i++ {
		d.SaveFilter("", models.FilterSpec{}, true)
	}

	filters, _ := d.ListFilters()
	historyCount := 0
	for _, f := range filters {
		if f.IsHistory {
			historyCount++
		}
	}
	if historyCount > 10 {
		t.Errorf("expected <= 10 history entries, got %d", historyCount)
	}
}
