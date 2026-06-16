package db

import "github.com/0xc0d/stella-web/internal/models"

func (d *DB) InsertSite(s models.Site) (int64, error) {
	res, err := d.db.Exec(
		`INSERT INTO sites (name, slug, base_url, type, config, language, enabled)
		 VALUES (?, ?, ?, ?, ?, ?, ?)`,
		s.Name, s.Slug, s.BaseURL, s.Type, s.Config, s.Language, s.Enabled,
	)
	if err != nil {
		return 0, err
	}
	return res.LastInsertId()
}

func (d *DB) ListSites() ([]models.Site, error) {
	rows, err := d.db.Query(`
		SELECT s.id, s.name, s.slug, s.base_url, s.type, s.config, s.language, s.enabled,
		       COALESCE(s.last_error, '') AS last_error,
		       COALESCE(s.last_scraped, '') AS last_scraped,
		       s.created_at,
		       COUNT(p.id) AS post_count,
		       COUNT(CASE WHEN p.is_read = 0 THEN 1 END) AS unread_count
		FROM sites s
		LEFT JOIN posts p ON p.site_id = s.id
		GROUP BY s.id
		ORDER BY post_count DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var sites []models.Site
	for rows.Next() {
		var s models.Site
		if err := rows.Scan(&s.ID, &s.Name, &s.Slug, &s.BaseURL, &s.Type,
			&s.Config, &s.Language, &s.Enabled,
			&s.LastError, &s.LastScraped,
			&s.CreatedAt,
			&s.PostCount, &s.UnreadCount); err != nil {
			return nil, err
		}
		sites = append(sites, s)
	}
	return sites, rows.Err()
}

func (d *DB) GetSiteBySlug(slug string) (*models.Site, error) {
	var s models.Site
	err := d.db.QueryRow(
		`SELECT id, name, slug, base_url, type, config, language, enabled,
		        COALESCE(last_error, '') AS last_error,
		        COALESCE(last_scraped, '') AS last_scraped,
		        created_at
		 FROM sites WHERE slug = ?`, slug,
	).Scan(&s.ID, &s.Name, &s.Slug, &s.BaseURL, &s.Type,
		&s.Config, &s.Language, &s.Enabled,
		&s.LastError, &s.LastScraped,
		&s.CreatedAt)
	if err != nil {
		return nil, err
	}
	return &s, nil
}

func (d *DB) UpdateSiteStatus(id int64, lastError string, lastScraped string) error {
	_, err := d.db.Exec(
		`UPDATE sites SET last_error = ?, last_scraped = ? WHERE id = ?`,
		lastError, lastScraped, id,
	)
	return err
}
