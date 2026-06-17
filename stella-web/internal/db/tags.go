package db

import "github.com/0xc0d/stella-web/internal/models"

func (d *DB) CreateTag(name string) (int64, error) {
	res, err := d.db.Exec("INSERT INTO tags (name) VALUES (?)", name)
	if err != nil {
		return 0, err
	}
	return res.LastInsertId()
}

func (d *DB) ListTags() ([]models.Tag, error) {
	rows, err := d.db.Query(`
		SELECT t.id, t.name, COUNT(pt.post_id) AS post_count
		FROM tags t
		LEFT JOIN post_tags pt ON pt.tag_id = t.id
		GROUP BY t.id
		ORDER BY t.name`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var tags []models.Tag
	for rows.Next() {
		var t models.Tag
		if err := rows.Scan(&t.ID, &t.Name, &t.PostCount); err != nil {
			return nil, err
		}
		tags = append(tags, t)
	}
	return tags, rows.Err()
}

func (d *DB) DeleteTag(id int64) error {
	_, err := d.db.Exec("DELETE FROM tags WHERE id = ?", id)
	return err
}

func (d *DB) SetPostTags(postID int64, tagIDs []int64) error {
	tx, err := d.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	if _, err := tx.Exec("DELETE FROM post_tags WHERE post_id = ?", postID); err != nil {
		return err
	}
	for _, tagID := range tagIDs {
		if _, err := tx.Exec("INSERT INTO post_tags (post_id, tag_id) VALUES (?, ?)", postID, tagID); err != nil {
			return err
		}
	}
	return tx.Commit()
}

func (d *DB) GetPostTags(postID int64) ([]string, error) {
	rows, err := d.db.Query(`
		SELECT t.name FROM tags t
		JOIN post_tags pt ON pt.tag_id = t.id
		WHERE pt.post_id = ?
		ORDER BY t.name`, postID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var tags []string
	for rows.Next() {
		var name string
		if err := rows.Scan(&name); err != nil {
			return nil, err
		}
		tags = append(tags, name)
	}
	return tags, rows.Err()
}

func (d *DB) GetOrCreateTag(name string) (int64, error) {
	_, err := d.db.Exec("INSERT OR IGNORE INTO tags (name) VALUES (?)", name)
	if err != nil {
		return 0, err
	}
	var id int64
	err = d.db.QueryRow("SELECT id FROM tags WHERE name = ?", name).Scan(&id)
	return id, err
}
