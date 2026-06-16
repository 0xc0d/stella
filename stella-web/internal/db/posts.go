package db

import (
	"database/sql"
	"fmt"
	"math"
	"strings"

	"github.com/0xc0d/stella-web/internal/models"
)

func (d *DB) InsertPost(p models.Post) (int64, error) {
	res, err := d.db.Exec(
		`INSERT OR IGNORE INTO posts (site_id, title, title_translated, url, norm_url, date, text, text_translated, language, is_read, is_bookmarked)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		p.SiteID, p.Title, p.TitleTranslated, p.URL, p.NormURL, p.Date,
		p.Text, p.TextTranslated, p.Language, p.IsRead, p.IsBookmarked,
	)
	if err != nil {
		return 0, err
	}
	id, err := res.LastInsertId()
	if err != nil {
		return 0, err
	}
	if id > 0 {
		d.db.Exec(
			`INSERT INTO posts_fts(rowid, title, title_translated, text, text_translated)
			 VALUES (?, ?, ?, ?, ?)`,
			id, p.Title, p.TitleTranslated, p.Text, p.TextTranslated,
		)
	}
	return id, nil
}

func (d *DB) GetPost(id int64) (*models.Post, error) {
	var p models.Post
	err := d.db.QueryRow(`
		SELECT p.id, p.site_id, p.title, p.title_translated, p.url, p.norm_url,
			   p.date, p.text, p.text_translated, p.language, p.is_read, p.is_bookmarked,
			   p.created_at, s.name, s.slug
		FROM posts p
		JOIN sites s ON s.id = p.site_id
		WHERE p.id = ?`, id,
	).Scan(&p.ID, &p.SiteID, &p.Title, &p.TitleTranslated, &p.URL, &p.NormURL,
		&p.Date, &p.Text, &p.TextTranslated, &p.Language, &p.IsRead, &p.IsBookmarked,
		&p.CreatedAt, &p.SiteName, &p.SiteSlug)
	if err != nil {
		return nil, err
	}
	tags, err := d.GetPostTags(id)
	if err == nil {
		p.Tags = tags
	}
	return &p, nil
}

func (d *DB) ListPosts(params models.PostListParams) (*models.PostListResult, error) {
	params.SetDefaults()

	var where []string
	var args []any

	if params.SiteSlug != "" {
		where = append(where, "s.slug = ?")
		args = append(args, params.SiteSlug)
	}
	if params.TagName != "" {
		where = append(where, "p.id IN (SELECT pt.post_id FROM post_tags pt JOIN tags t ON t.id = pt.tag_id WHERE t.name = ?)")
		args = append(args, params.TagName)
	}
	if params.DateFrom != "" {
		where = append(where, "p.date >= ?")
		args = append(args, params.DateFrom)
	}
	if params.DateTo != "" {
		where = append(where, "p.date <= ?")
		args = append(args, params.DateTo)
	}
	if params.Bookmarked != nil && *params.Bookmarked {
		where = append(where, "p.is_bookmarked = 1")
	}
	if params.Unread != nil && *params.Unread {
		where = append(where, "p.is_read = 0")
	}
	if params.Language != "" {
		where = append(where, "s.language = ?")
		args = append(args, params.Language)
	}

	whereClause := ""
	if len(where) > 0 {
		whereClause = "WHERE " + strings.Join(where, " AND ")
	}

	var total int
	countSQL := fmt.Sprintf(`SELECT COUNT(*) FROM posts p JOIN sites s ON s.id = p.site_id %s`, whereClause)
	if err := d.db.QueryRow(countSQL, args...).Scan(&total); err != nil {
		return nil, err
	}

	totalPages := int(math.Ceil(float64(total) / float64(params.Limit)))
	offset := (params.Page - 1) * params.Limit

	listSQL := fmt.Sprintf(`
		SELECT p.id, p.site_id, p.title, p.title_translated, p.url, p.date,
			   p.language, p.is_read, p.is_bookmarked, p.created_at, s.name, s.slug
		FROM posts p
		JOIN sites s ON s.id = p.site_id
		%s
		ORDER BY p.date DESC
		LIMIT ? OFFSET ?`, whereClause)

	listArgs := append(args, params.Limit, offset)
	rows, err := d.db.Query(listSQL, listArgs...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var posts []models.Post
	for rows.Next() {
		var p models.Post
		if err := rows.Scan(&p.ID, &p.SiteID, &p.Title, &p.TitleTranslated, &p.URL, &p.Date,
			&p.Language, &p.IsRead, &p.IsBookmarked, &p.CreatedAt, &p.SiteName, &p.SiteSlug); err != nil {
			return nil, err
		}
		posts = append(posts, p)
	}

	return &models.PostListResult{
		Posts:      posts,
		Total:      total,
		Page:       params.Page,
		Limit:      params.Limit,
		TotalPages: totalPages,
	}, rows.Err()
}

func (d *DB) UpdatePostRead(id int64, read bool) error {
	_, err := d.db.Exec("UPDATE posts SET is_read = ? WHERE id = ?", read, id)
	return err
}

func (d *DB) UpdatePostBookmark(id int64, bookmarked bool) error {
	_, err := d.db.Exec("UPDATE posts SET is_bookmarked = ? WHERE id = ?", bookmarked, id)
	return err
}

func (d *DB) SearchPosts(query string, limit int) ([]models.Post, error) {
	if limit < 1 || limit > 100 {
		limit = 20
	}
	rows, err := d.db.Query(`
		SELECT p.id, p.site_id, p.title, p.title_translated, p.url, p.date,
			   p.language, p.is_read, p.is_bookmarked, p.created_at, s.name, s.slug,
			   snippet(posts_fts, 0, '<mark>', '</mark>', '…', 32) AS snippet
		FROM posts_fts fts
		JOIN posts p ON p.id = fts.rowid
		JOIN sites s ON s.id = p.site_id
		WHERE posts_fts MATCH ?
		ORDER BY rank
		LIMIT ?`, query, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var posts []models.Post
	for rows.Next() {
		var p models.Post
		var snippet sql.NullString
		if err := rows.Scan(&p.ID, &p.SiteID, &p.Title, &p.TitleTranslated, &p.URL, &p.Date,
			&p.Language, &p.IsRead, &p.IsBookmarked, &p.CreatedAt, &p.SiteName, &p.SiteSlug,
			&snippet); err != nil {
			return nil, err
		}
		posts = append(posts, p)
	}
	return posts, rows.Err()
}
