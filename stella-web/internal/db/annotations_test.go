package db

import (
	"testing"

	"github.com/0xc0d/stella-web/internal/models"
)

func seedPost(t *testing.T, d *DB) (int64, int64) {
	t.Helper()
	siteID := seedSite(t, d)
	text := "This is the full article text for testing annotations."
	postID, err := d.InsertPost(models.Post{
		SiteID: siteID, Title: "Annotation Test Article", URL: "https://test.com/ann-1",
		NormURL: "https://test.com/ann-1", Date: "2026-06-01", Text: &text,
	})
	if err != nil {
		t.Fatalf("seed post: %v", err)
	}
	return siteID, postID
}

func TestAnnotationCRUD(t *testing.T) {
	d := testDB(t)
	_, postID := seedPost(t, d)

	start, end := 12, 28
	note := "interesting point"
	a := models.Annotation{
		PostID:      postID,
		Text:        "full article text",
		Note:        &note,
		StartOffset: &start,
		EndOffset:   &end,
		Color:       "yellow",
	}

	id, err := d.CreateAnnotation(a)
	if err != nil {
		t.Fatalf("CreateAnnotation: %v", err)
	}
	if id == 0 {
		t.Fatal("expected non-zero ID")
	}

	anns, err := d.ListAnnotationsByPost(postID)
	if err != nil {
		t.Fatalf("ListAnnotationsByPost: %v", err)
	}
	if len(anns) != 1 {
		t.Fatalf("expected 1 annotation, got %d", len(anns))
	}
	if anns[0].Text != "full article text" {
		t.Errorf("unexpected text: %q", anns[0].Text)
	}
	if anns[0].Color != "yellow" {
		t.Errorf("unexpected color: %q", anns[0].Color)
	}
	if anns[0].Note == nil || *anns[0].Note != "interesting point" {
		t.Errorf("unexpected note: %v", anns[0].Note)
	}

	newNote := "updated note"
	newColor := "green"
	err = d.UpdateAnnotation(id, &newNote, &newColor)
	if err != nil {
		t.Fatalf("UpdateAnnotation: %v", err)
	}

	anns, _ = d.ListAnnotationsByPost(postID)
	if anns[0].Color != "green" {
		t.Errorf("color not updated: %q", anns[0].Color)
	}
	if *anns[0].Note != "updated note" {
		t.Errorf("note not updated: %q", *anns[0].Note)
	}

	err = d.DeleteAnnotation(id)
	if err != nil {
		t.Fatalf("DeleteAnnotation: %v", err)
	}

	anns, _ = d.ListAnnotationsByPost(postID)
	if len(anns) != 0 {
		t.Errorf("expected 0 annotations after delete, got %d", len(anns))
	}
}

func TestListAnnotatedPosts(t *testing.T) {
	d := testDB(t)
	_, postID := seedPost(t, d)

	summaries, err := d.ListAnnotatedPosts()
	if err != nil {
		t.Fatalf("ListAnnotatedPosts: %v", err)
	}
	if len(summaries) != 0 {
		t.Errorf("expected 0 summaries before any annotations, got %d", len(summaries))
	}

	start, end := 0, 5
	d.CreateAnnotation(models.Annotation{
		PostID: postID, Text: "This", StartOffset: &start, EndOffset: &end, Color: "blue",
	})
	start2, end2 := 10, 20
	d.CreateAnnotation(models.Annotation{
		PostID: postID, Text: "full artic", StartOffset: &start2, EndOffset: &end2, Color: "pink",
	})

	summaries, err = d.ListAnnotatedPosts()
	if err != nil {
		t.Fatalf("ListAnnotatedPosts: %v", err)
	}
	if len(summaries) != 1 {
		t.Fatalf("expected 1 annotated post, got %d", len(summaries))
	}
	if summaries[0].AnnotationCount != 2 {
		t.Errorf("expected annotation_count=2, got %d", summaries[0].AnnotationCount)
	}
	if summaries[0].Title != "Annotation Test Article" {
		t.Errorf("unexpected title: %q", summaries[0].Title)
	}
}

func TestAnnotatedPostFilter(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)

	text := "Article with annotations"
	postID1, _ := d.InsertPost(models.Post{
		SiteID: siteID, Title: "With Annotations", URL: "https://test.com/a1",
		NormURL: "https://test.com/a1", Date: "2026-06-01", Text: &text,
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Without Annotations", URL: "https://test.com/a2",
		NormURL: "https://test.com/a2", Date: "2026-06-02", Text: &text,
	})

	start, end := 0, 7
	d.CreateAnnotation(models.Annotation{
		PostID: postID1, Text: "Article", StartOffset: &start, EndOffset: &end, Color: "yellow",
	})

	annotated := true
	result, err := d.ListPosts(models.PostListParams{Annotated: &annotated, Page: 1, Limit: 50})
	if err != nil {
		t.Fatalf("ListPosts annotated: %v", err)
	}
	if result.Total != 1 {
		t.Errorf("expected 1 annotated post, got %d", result.Total)
	}
	if result.Posts[0].Title != "With Annotations" {
		t.Errorf("wrong post: %q", result.Posts[0].Title)
	}
}

func TestMultipleAnnotationColors(t *testing.T) {
	d := testDB(t)
	_, postID := seedPost(t, d)

	colors := []string{"yellow", "green", "blue", "pink", "purple"}
	for i, color := range colors {
		start, end := i*5, i*5+4
		d.CreateAnnotation(models.Annotation{
			PostID: postID, Text: "text", StartOffset: &start, EndOffset: &end, Color: color,
		})
	}

	anns, err := d.ListAnnotationsByPost(postID)
	if err != nil {
		t.Fatalf("ListAnnotationsByPost: %v", err)
	}
	if len(anns) != 5 {
		t.Fatalf("expected 5 annotations, got %d", len(anns))
	}
	for i, a := range anns {
		if a.Color != colors[i] {
			t.Errorf("annotation %d: expected color %q, got %q", i, colors[i], a.Color)
		}
	}
}
