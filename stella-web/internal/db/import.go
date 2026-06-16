package db

// BookmarkByURL marks a post as bookmarked by its normalized URL.
// Returns nil even if no row matched (idempotent).
func (d *DB) BookmarkByURL(normURL string) error {
	_, err := d.db.Exec("UPDATE posts SET is_bookmarked = 1 WHERE norm_url = ?", normURL)
	return err
}

// GetPostIDByURL returns the ID of a post by its normalized URL.
func (d *DB) GetPostIDByURL(normURL string) (int64, error) {
	var id int64
	err := d.db.QueryRow("SELECT id FROM posts WHERE norm_url = ? LIMIT 1", normURL).Scan(&id)
	return id, err
}

// GetPostTagIDs returns the tag IDs currently assigned to a post.
func (d *DB) GetPostTagIDs(postID int64) ([]int64, error) {
	rows, err := d.db.Query("SELECT tag_id FROM post_tags WHERE post_id = ?", postID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var ids []int64
	for rows.Next() {
		var id int64
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, rows.Err()
}
