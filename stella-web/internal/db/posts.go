package db

import (
	"database/sql"
	"fmt"
	"log"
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
		if _, err := d.db.Exec(
			`INSERT INTO posts_fts(rowid, title, title_translated, text, text_translated)
			 VALUES (?, ?, ?, ?, ?)`,
			id, p.Title, p.TitleTranslated, p.Text, p.TextTranslated,
		); err != nil {
			log.Printf("fts insert post %d: %v", id, err)
		}
	}
	return id, nil
}

func (d *DB) GetPostByNormURL(normURL string) (*models.Post, error) {
	var p models.Post
	err := d.read.QueryRow(`
		SELECT p.id, p.site_id, p.title, p.title_translated, p.url, p.norm_url,
			   p.date, p.text, p.text_translated, p.language, p.is_read, p.is_bookmarked,
			   p.created_at, s.name, s.slug
		FROM posts p
		JOIN sites s ON s.id = p.site_id
		WHERE p.norm_url = ?`, normURL,
	).Scan(&p.ID, &p.SiteID, &p.Title, &p.TitleTranslated, &p.URL, &p.NormURL,
		&p.Date, &p.Text, &p.TextTranslated, &p.Language, &p.IsRead, &p.IsBookmarked,
		&p.CreatedAt, &p.SiteName, &p.SiteSlug)
	if err != nil {
		return nil, err
	}
	return &p, nil
}

func (d *DB) GetPost(id int64) (*models.Post, error) {
	var p models.Post
	err := d.read.QueryRow(`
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

func buildWhereClause(params models.PostListParams) (string, []any) {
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
		args = append(args, params.DateTo+" 23:59:59")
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
	if params.Annotated != nil && *params.Annotated {
		where = append(where, "p.id IN (SELECT DISTINCT post_id FROM annotations)")
	}
	if params.Query != "" {
		where = append(where, "p.id IN (SELECT rowid FROM posts_fts WHERE posts_fts MATCH ?)")
		args = append(args, "{title title_translated}: "+prefixFTS(params.Query))
	}
	if params.TitleWords != "" {
		ftsQ, ftsArgs := buildFTSWordFilter(params.TitleWords, params.TitleMode, "title title_translated")
		where = append(where, ftsQ)
		args = append(args, ftsArgs...)
	}
	if params.TextWords != "" {
		ftsQ, ftsArgs := buildFTSWordFilter(params.TextWords, params.TextMode, "text text_translated")
		where = append(where, ftsQ)
		args = append(args, ftsArgs...)
	}

	clause := ""
	if len(where) > 0 {
		clause = "WHERE " + strings.Join(where, " AND ")
	}
	return clause, args
}

func (d *DB) ListPosts(params models.PostListParams) (*models.PostListResult, error) {
	params.SetDefaults()

	whereClause, args := buildWhereClause(params)

	var total int
	countSQL := fmt.Sprintf(`SELECT COUNT(*) FROM posts p JOIN sites s ON s.id = p.site_id %s`, whereClause)
	if err := d.read.QueryRow(countSQL, args...).Scan(&total); err != nil {
		return nil, err
	}

	totalPages := int(math.Ceil(float64(total) / float64(params.Limit)))
	offset := (params.Page - 1) * params.Limit

	listSQL := fmt.Sprintf(`
		SELECT p.id, p.site_id, p.title, p.title_translated, p.url, p.date,
			   p.language, p.is_read, p.is_bookmarked, p.created_at, s.name, s.slug,
			   (SELECT COUNT(*) FROM annotations a WHERE a.post_id = p.id) AS annotation_count
		FROM posts p
		JOIN sites s ON s.id = p.site_id
		%s
		ORDER BY p.date DESC
		LIMIT ? OFFSET ?`, whereClause)

	listArgs := append(args, params.Limit, offset)
	rows, err := d.read.Query(listSQL, listArgs...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	posts := make([]models.Post, 0)
	for rows.Next() {
		var p models.Post
		if err := rows.Scan(&p.ID, &p.SiteID, &p.Title, &p.TitleTranslated, &p.URL, &p.Date,
			&p.Language, &p.IsRead, &p.IsBookmarked, &p.CreatedAt, &p.SiteName, &p.SiteSlug, &p.AnnotationCount); err != nil {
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
	escaped := prefixFTS(query)
	if escaped == "" {
		return []models.Post{}, nil
	}
	rows, err := d.read.Query(`
		SELECT p.id, p.site_id, p.title, p.title_translated, p.url, p.date,
			   p.language, p.is_read, p.is_bookmarked, p.created_at, s.name, s.slug,
			   snippet(posts_fts, 0, '<mark>', '</mark>', '…', 32) AS snippet
		FROM posts_fts fts
		JOIN posts p ON p.id = fts.rowid
		JOIN sites s ON s.id = p.site_id
		WHERE posts_fts MATCH ?
		ORDER BY rank
		LIMIT ?`, escaped, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	posts := make([]models.Post, 0)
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

type MonthCount struct {
	Month string `json:"month"`
	Count int    `json:"count"`
}

func (d *DB) GetTimelineCounts(params models.PostListParams, granularity string) ([]MonthCount, error) {
	whereClause, args := buildWhereClause(params)

	// Exclude archive sites from timeline (they have old dates that skew the chart)
	if whereClause == "" {
		whereClause = "WHERE s.type != 'archive'"
	} else {
		whereClause += " AND s.type != 'archive'"
	}

	dateFmt := "%Y-%m"
	if granularity == "daily" {
		dateFmt = "%Y-%m-%d"
	}

	query := fmt.Sprintf(`
		SELECT strftime('%s',
			CASE
				WHEN p.date LIKE '%%/%%/%%%%' THEN substr(p.date,-4) || '-' || substr(p.date,4,2) || '-' || substr(p.date,1,2)
				WHEN p.date LIKE '%%.%%.%%%%' THEN substr(p.date,7,4) || '-' || substr(p.date,4,2) || '-' || substr(p.date,1,2)
				ELSE p.date
			END
		) AS period, COUNT(*) AS cnt
		FROM posts p
		JOIN sites s ON s.id = p.site_id
		%s
		GROUP BY period
		HAVING period IS NOT NULL
		ORDER BY period`, dateFmt, whereClause)

	rows, err := d.read.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	counts := make([]MonthCount, 0)
	for rows.Next() {
		var mc MonthCount
		if err := rows.Scan(&mc.Month, &mc.Count); err != nil {
			return nil, err
		}
		counts = append(counts, mc)
	}
	return counts, rows.Err()
}

func buildWordFilter(words string, mode string, cols []string) (string, []any) {
	var parts []string
	for _, p := range strings.Split(words, "|||") {
		if t := strings.TrimSpace(p); t != "" {
			parts = append(parts, t)
		}
	}
	if len(parts) == 0 {
		return "1=1", nil
	}

	joiner := " OR "
	if mode == "all" {
		joiner = " AND "
	}

	var clauses []string
	var args []any
	for _, word := range parts {
		var colClauses []string
		for _, col := range cols {
			colClauses = append(colClauses, fmt.Sprintf("COALESCE(%s,'') LIKE ?", col))
			args = append(args, "%"+word+"%")
		}
		clauses = append(clauses, "("+strings.Join(colClauses, " OR ")+")")
	}
	return "(" + strings.Join(clauses, joiner) + ")", args
}

var ftsKeywords = map[string]bool{
	"AND": true, "OR": true, "NOT": true, "NEAR": true,
}

func escapeFTS(s string) string {
	s = strings.TrimSpace(s)
	if s == "" {
		return s
	}
	var b strings.Builder
	for _, r := range s {
		switch r {
		case '"', '*', '(', ')', '{', '}', '^', ':', '-':
			b.WriteRune(' ')
		default:
			b.WriteRune(r)
		}
	}
	cleaned := strings.TrimSpace(b.String())
	words := strings.Fields(cleaned)
	var kept []string
	for _, w := range words {
		if !ftsKeywords[strings.ToUpper(w)] {
			kept = append(kept, w)
		}
	}
	return strings.Join(kept, " ")
}

func prefixFTS(s string) string {
	escaped := escapeFTS(s)
	if escaped == "" {
		return escaped
	}
	words := strings.Fields(escaped)
	for i, w := range words {
		words[i] = w + "*"
	}
	return strings.Join(words, " ")
}

func buildFTSWordFilter(words string, mode string, cols string) (string, []any) {
	var parts []string
	for _, p := range strings.Split(words, "|||") {
		if t := strings.TrimSpace(p); t != "" {
			parts = append(parts, escapeFTS(t))
		}
	}
	if len(parts) == 0 {
		return "1=1", nil
	}

	joiner := " OR "
	if mode == "all" {
		joiner = " AND "
	}

	ftsExpr := "{" + cols + "}: (" + strings.Join(parts, joiner) + ")"
	return "p.id IN (SELECT rowid FROM posts_fts WHERE posts_fts MATCH ?)", []any{ftsExpr}
}
