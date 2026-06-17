package db

import (
	"encoding/json"

	"github.com/0xc0d/stella-web/internal/models"
)

func (d *DB) ListFilters() ([]models.SavedFilter, error) {
	rows, err := d.db.Query(
		`SELECT id, name, spec, is_history, created_at FROM saved_filters ORDER BY created_at DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var filters []models.SavedFilter
	for rows.Next() {
		var f models.SavedFilter
		var specJSON string
		if err := rows.Scan(&f.ID, &f.Name, &specJSON, &f.IsHistory, &f.CreatedAt); err != nil {
			return nil, err
		}
		if err := json.Unmarshal([]byte(specJSON), &f.Spec); err != nil {
			continue
		}
		filters = append(filters, f)
	}
	return filters, rows.Err()
}

func (d *DB) SaveFilter(name string, spec models.FilterSpec, isHistory bool) (int64, error) {
	specJSON, err := json.Marshal(spec)
	if err != nil {
		return 0, err
	}
	if isHistory {
		d.db.Exec(`DELETE FROM saved_filters WHERE is_history = 1 AND id NOT IN
			(SELECT id FROM saved_filters WHERE is_history = 1 ORDER BY created_at DESC LIMIT 9)`)
	}
	res, err := d.db.Exec(
		`INSERT INTO saved_filters (name, spec, is_history) VALUES (?, ?, ?)`,
		name, string(specJSON), isHistory,
	)
	if err != nil {
		return 0, err
	}
	return res.LastInsertId()
}

func (d *DB) DeleteFilter(id int64) error {
	_, err := d.db.Exec("DELETE FROM saved_filters WHERE id = ?", id)
	return err
}
