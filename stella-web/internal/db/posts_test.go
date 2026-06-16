package db

import (
	"testing"

	"github.com/0xc0d/stella-web/internal/models"
)

func seedSite(t *testing.T, d *DB) int64 {
	t.Helper()
	id, err := d.InsertSite(models.Site{
		Name: "Test", Slug: "test", BaseURL: "https://test.com",
		Type: "alm", Config: "{}", Language: "en", Enabled: true,
	})
	if err != nil {
		t.Fatalf("seed site: %v", err)
	}
	return id
}

func TestInsertAndGetPost(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)

	post := models.Post{
		SiteID:  siteID,
		Title:   "Test Article",
		URL:     "https://test.com/article-1",
		NormURL: "https://test.com/article-1",
		Date:    "2026-06-15 10:00",
	}
	id, err := d.InsertPost(post)
	if err != nil {
		t.Fatalf("InsertPost: %v", err)
	}

	got, err := d.GetPost(id)
	if err != nil {
		t.Fatalf("GetPost: %v", err)
	}
	if got.Title != "Test Article" {
		t.Errorf("expected title 'Test Article', got %q", got.Title)
	}
	if got.SiteName != "Test" {
		t.Errorf("expected site_name 'Test', got %q", got.SiteName)
	}
}

func TestListPosts_Pagination(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)

	for i := 0; i < 5; i++ {
		d.InsertPost(models.Post{
			SiteID: siteID, Title: "Post", URL: "https://test.com/" + string(rune('a'+i)),
			NormURL: "https://test.com/" + string(rune('a'+i)), Date: "2026-06-15 10:00",
		})
	}

	result, err := d.ListPosts(models.PostListParams{Page: 1, Limit: 2})
	if err != nil {
		t.Fatalf("ListPosts: %v", err)
	}
	if result.Total != 5 {
		t.Errorf("expected total 5, got %d", result.Total)
	}
	if len(result.Posts) != 2 {
		t.Errorf("expected 2 posts on page, got %d", len(result.Posts))
	}
	if result.TotalPages != 3 {
		t.Errorf("expected 3 pages, got %d", result.TotalPages)
	}
}

func TestUpdatePostReadBookmark(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)
	id, _ := d.InsertPost(models.Post{
		SiteID: siteID, Title: "Test", URL: "https://test.com/x",
		NormURL: "https://test.com/x", Date: "2026-06-15",
	})

	err := d.UpdatePostRead(id, true)
	if err != nil {
		t.Fatalf("UpdatePostRead: %v", err)
	}
	post, _ := d.GetPost(id)
	if !post.IsRead {
		t.Error("expected is_read=true")
	}

	err = d.UpdatePostBookmark(id, true)
	if err != nil {
		t.Fatalf("UpdatePostBookmark: %v", err)
	}
	post, _ = d.GetPost(id)
	if !post.IsBookmarked {
		t.Error("expected is_bookmarked=true")
	}
}
