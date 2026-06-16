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

func TestListPosts_QueryFilter(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)

	d.InsertPost(models.Post{
		SiteID: siteID, Title: "EU sanctions against Russia",
		URL: "https://test.com/eu", NormURL: "https://test.com/eu", Date: "2026-06-15",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Local weather forecast",
		URL: "https://test.com/weather", NormURL: "https://test.com/weather", Date: "2026-06-15",
	})

	result, err := d.ListPosts(models.PostListParams{Query: "sanctions", Page: 1, Limit: 10})
	if err != nil {
		t.Fatalf("ListPosts query: %v", err)
	}
	if result.Total != 1 {
		t.Errorf("expected 1 result for query 'sanctions', got %d", result.Total)
	}
	if len(result.Posts) > 0 && result.Posts[0].Title != "EU sanctions against Russia" {
		t.Errorf("unexpected post title: %q", result.Posts[0].Title)
	}
}

func TestListPosts_DateRangeFilter(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)

	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Old article",
		URL: "https://test.com/old", NormURL: "https://test.com/old", Date: "2025-01-10",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "New article",
		URL: "https://test.com/new", NormURL: "https://test.com/new", Date: "2026-06-15",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Mid article",
		URL: "https://test.com/mid", NormURL: "https://test.com/mid", Date: "2025-06-01",
	})

	result, err := d.ListPosts(models.PostListParams{DateFrom: "2025-06-01", DateTo: "2025-12-31", Page: 1, Limit: 10})
	if err != nil {
		t.Fatalf("ListPosts date range: %v", err)
	}
	if result.Total != 1 {
		t.Errorf("expected 1 result in date range, got %d", result.Total)
	}
	if len(result.Posts) > 0 && result.Posts[0].Title != "Mid article" {
		t.Errorf("unexpected title in range: %q", result.Posts[0].Title)
	}
}

func TestListPosts_LanguageFilter(t *testing.T) {
	d := testDB(t)

	// Two sites with different languages
	enID, _ := d.InsertSite(models.Site{
		Name: "English Site", Slug: "en-site", BaseURL: "https://en.com",
		Type: "alm", Config: "{}", Language: "en", Enabled: true,
	})
	deID, _ := d.InsertSite(models.Site{
		Name: "German Site", Slug: "de-site", BaseURL: "https://de.com",
		Type: "alm", Config: "{}", Language: "de", Enabled: true,
	})

	d.InsertPost(models.Post{
		SiteID: enID, Title: "English article",
		URL: "https://en.com/1", NormURL: "https://en.com/1", Date: "2026-06-15",
	})
	d.InsertPost(models.Post{
		SiteID: deID, Title: "German article",
		URL: "https://de.com/1", NormURL: "https://de.com/1", Date: "2026-06-15",
	})

	result, err := d.ListPosts(models.PostListParams{Language: "de", Page: 1, Limit: 10})
	if err != nil {
		t.Fatalf("ListPosts language: %v", err)
	}
	if result.Total != 1 {
		t.Errorf("expected 1 German post, got %d", result.Total)
	}
	if len(result.Posts) > 0 && result.Posts[0].Title != "German article" {
		t.Errorf("unexpected title: %q", result.Posts[0].Title)
	}
}

func TestListPosts_CombinedFilters(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)

	postID, _ := d.InsertPost(models.Post{
		SiteID: siteID, Title: "Tagged recent article",
		URL: "https://test.com/tagged", NormURL: "https://test.com/tagged", Date: "2026-06-15",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Old article",
		URL: "https://test.com/old2", NormURL: "https://test.com/old2", Date: "2025-01-01",
	})

	tagID, _ := d.CreateTag("politics")
	d.SetPostTags(postID, []int64{tagID})

	// Filter: site + tag + date
	result, err := d.ListPosts(models.PostListParams{
		SiteSlug: "test",
		TagName:  "politics",
		DateFrom: "2026-01-01",
		Page:     1, Limit: 10,
	})
	if err != nil {
		t.Fatalf("ListPosts combined: %v", err)
	}
	if result.Total != 1 {
		t.Errorf("expected 1 combined-filter result, got %d", result.Total)
	}
}

func TestListPosts_BookmarkedFilter(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)

	id1, _ := d.InsertPost(models.Post{
		SiteID: siteID, Title: "Bookmarked",
		URL: "https://test.com/bm", NormURL: "https://test.com/bm", Date: "2026-06-15",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Not bookmarked",
		URL: "https://test.com/nobm", NormURL: "https://test.com/nobm", Date: "2026-06-15",
	})
	d.UpdatePostBookmark(id1, true)

	boolTrue := true
	result, err := d.ListPosts(models.PostListParams{Bookmarked: &boolTrue, Page: 1, Limit: 10})
	if err != nil {
		t.Fatalf("ListPosts bookmarked: %v", err)
	}
	if result.Total != 1 {
		t.Errorf("expected 1 bookmarked post, got %d", result.Total)
	}
}

func TestListPosts_UnreadFilter(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)

	id1, _ := d.InsertPost(models.Post{
		SiteID: siteID, Title: "Read post",
		URL: "https://test.com/read", NormURL: "https://test.com/read", Date: "2026-06-15",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Unread post",
		URL: "https://test.com/unread", NormURL: "https://test.com/unread", Date: "2026-06-15",
	})
	d.UpdatePostRead(id1, true)

	boolTrue := true
	result, err := d.ListPosts(models.PostListParams{Unread: &boolTrue, Page: 1, Limit: 10})
	if err != nil {
		t.Fatalf("ListPosts unread: %v", err)
	}
	if result.Total != 1 {
		t.Errorf("expected 1 unread post, got %d", result.Total)
	}
	if len(result.Posts) > 0 && result.Posts[0].Title != "Unread post" {
		t.Errorf("unexpected title: %q", result.Posts[0].Title)
	}
}
