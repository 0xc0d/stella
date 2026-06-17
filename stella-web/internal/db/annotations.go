package db

import (
	"strings"

	"github.com/0xc0d/stella-web/internal/models"
)

func (d *DB) CreateAnnotation(a models.Annotation) (int64, error) {
	res, err := d.db.Exec(
		`INSERT INTO annotations (post_id, text, note, start_offset, end_offset, color)
		 VALUES (?, ?, ?, ?, ?, ?)`,
		a.PostID, a.Text, a.Note, a.StartOffset, a.EndOffset, a.Color,
	)
	if err != nil {
		return 0, err
	}
	return res.LastInsertId()
}

func (d *DB) ListAnnotationsByPost(postID int64) ([]models.Annotation, error) {
	rows, err := d.read.Query(
		`SELECT id, post_id, text, note, start_offset, end_offset, color, created_at
		 FROM annotations WHERE post_id = ? ORDER BY start_offset ASC`, postID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	annotations := make([]models.Annotation, 0)
	for rows.Next() {
		var a models.Annotation
		if err := rows.Scan(&a.ID, &a.PostID, &a.Text, &a.Note, &a.StartOffset, &a.EndOffset, &a.Color, &a.CreatedAt); err != nil {
			return nil, err
		}
		annotations = append(annotations, a)
	}
	return annotations, rows.Err()
}

func (d *DB) UpdateAnnotation(id int64, note *string, color *string) error {
	var sets []string
	var args []any
	if note != nil {
		sets = append(sets, "note = ?")
		args = append(args, *note)
	}
	if color != nil {
		sets = append(sets, "color = ?")
		args = append(args, *color)
	}
	if len(sets) == 0 {
		return nil
	}
	args = append(args, id)
	_, err := d.db.Exec(
		"UPDATE annotations SET "+strings.Join(sets, ", ")+" WHERE id = ?",
		args...,
	)
	return err
}

func (d *DB) DeleteAnnotation(id int64) error {
	_, err := d.db.Exec(`DELETE FROM annotations WHERE id = ?`, id)
	return err
}

func (d *DB) ListAnnotatedPosts() ([]models.AnnotatedPostSummary, error) {
	rows, err := d.read.Query(`
		SELECT p.id, p.title, p.title_translated, p.date, s.name, s.slug,
			   COUNT(a.id) as annotation_count, MAX(a.created_at) as last_annotated
		FROM annotations a
		JOIN posts p ON p.id = a.post_id
		JOIN sites s ON s.id = p.site_id
		GROUP BY a.post_id
		ORDER BY last_annotated DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	summaries := make([]models.AnnotatedPostSummary, 0)
	for rows.Next() {
		var s models.AnnotatedPostSummary
		if err := rows.Scan(&s.ID, &s.Title, &s.TitleTranslated, &s.Date, &s.SiteName, &s.SiteSlug,
			&s.AnnotationCount, &s.LastAnnotated); err != nil {
			return nil, err
		}
		summaries = append(summaries, s)
	}
	return summaries, rows.Err()
}
