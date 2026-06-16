package db

import "testing"

func TestSettingsCRUD(t *testing.T) {
	d := testDB(t)

	// Set
	if err := d.SetSetting("theme", "dark"); err != nil {
		t.Fatalf("SetSetting: %v", err)
	}

	// Get
	val, err := d.GetSetting("theme")
	if err != nil {
		t.Fatalf("GetSetting: %v", err)
	}
	if val != "dark" {
		t.Errorf("expected 'dark', got %q", val)
	}

	// Upsert
	if err := d.SetSetting("theme", "light"); err != nil {
		t.Fatalf("SetSetting upsert: %v", err)
	}
	val, _ = d.GetSetting("theme")
	if val != "light" {
		t.Errorf("expected 'light' after upsert, got %q", val)
	}

	// GetAll
	d.SetSetting("font_size", "18")
	all, err := d.GetAllSettings()
	if err != nil {
		t.Fatalf("GetAllSettings: %v", err)
	}
	if len(all) != 2 {
		t.Errorf("expected 2 settings, got %d", len(all))
	}
}
