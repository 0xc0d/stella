package db

import (
	"fmt"
	"strings"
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
			SiteID: siteID, Title: fmt.Sprintf("Post %d", i), URL: "https://test.com/" + string(rune('a'+i)),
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

func TestBuildWordFilter(t *testing.T) {
	tests := []struct {
		name      string
		words     string
		mode      string
		cols      []string
		wantJoin  string
		wantArgs  int
	}{
		{"empty words", "", "any", []string{"title"}, "1=1", 0},
		{"single word any", "hello", "any", []string{"title"}, "COALESCE", 1},
		{"two words any mode", "hello|||world", "any", []string{"title"}, " OR ", 2},
		{"two words all mode", "hello|||world", "all", []string{"title"}, " AND ", 2},
		{"two columns doubles args", "test", "any", []string{"title", "text"}, "COALESCE", 2},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			clause, args := buildWordFilter(tt.words, tt.mode, tt.cols)
			if !strings.Contains(clause, tt.wantJoin) {
				t.Errorf("clause %q missing %q", clause, tt.wantJoin)
			}
			if len(args) < tt.wantArgs {
				t.Errorf("expected at least %d args, got %d", tt.wantArgs, len(args))
			}
		})
	}
}

func TestListPosts_EmptyReturnsEmptySlice(t *testing.T) {
	d := testDB(t)
	result, err := d.ListPosts(models.PostListParams{})
	if err != nil {
		t.Fatalf("ListPosts: %v", err)
	}
	if result.Posts == nil {
		t.Error("Posts should be empty slice [], not nil")
	}
	if len(result.Posts) != 0 {
		t.Errorf("expected 0 posts, got %d", len(result.Posts))
	}
}

func TestListPosts_WordFilters(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)

	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Iran sanctions news",
		URL: "https://test.com/iran", NormURL: "https://test.com/iran", Date: "2026-01-01",
		Text: strPtr("Article about Iran policy changes"),
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Gaza humanitarian crisis",
		URL: "https://test.com/gaza", NormURL: "https://test.com/gaza", Date: "2026-01-02",
		Text: strPtr("Report on Gaza situation"),
	})

	// Title filter: any word
	result, _ := d.ListPosts(models.PostListParams{TitleWords: "Iran", TitleMode: "any"})
	if result.Total != 1 {
		t.Errorf("title 'Iran' any: expected 1, got %d", result.Total)
	}

	// Title filter: any of two words
	result, _ = d.ListPosts(models.PostListParams{TitleWords: "Iran|||Gaza", TitleMode: "any"})
	if result.Total != 2 {
		t.Errorf("title 'Iran|||Gaza' any: expected 2, got %d", result.Total)
	}

	// Title filter: all of two words (no match)
	result, _ = d.ListPosts(models.PostListParams{TitleWords: "Iran|||Gaza", TitleMode: "all"})
	if result.Total != 0 {
		t.Errorf("title 'Iran|||Gaza' all: expected 0, got %d", result.Total)
	}

	// Text filter
	result, _ = d.ListPosts(models.PostListParams{TextWords: "policy", TextMode: "any"})
	if result.Total != 1 {
		t.Errorf("text 'policy': expected 1, got %d", result.Total)
	}
}

func TestGetTimelineCounts_MonthlySingleSite(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)

	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Jan post 1",
		URL: "https://test.com/j1", NormURL: "https://test.com/j1", Date: "2026-01-15",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Jan post 2",
		URL: "https://test.com/j2", NormURL: "https://test.com/j2", Date: "2026-01-20",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Feb post",
		URL: "https://test.com/f1", NormURL: "https://test.com/f1", Date: "2026-02-05",
	})

	counts, err := d.GetTimelineCounts(models.PostListParams{SiteSlug: "test"}, "monthly")
	if err != nil {
		t.Fatalf("GetTimelineCounts: %v", err)
	}
	if len(counts) != 2 {
		t.Fatalf("expected 2 months, got %d", len(counts))
	}
	if counts[0].Month != "2026-01" || counts[0].Count != 2 {
		t.Errorf("expected 2026-01 count=2, got %s count=%d", counts[0].Month, counts[0].Count)
	}
	if counts[1].Month != "2026-02" || counts[1].Count != 1 {
		t.Errorf("expected 2026-02 count=1, got %s count=%d", counts[1].Month, counts[1].Count)
	}
}

func TestGetTimelineCounts_MonthlyAllSites(t *testing.T) {
	d := testDB(t)

	site1, _ := d.InsertSite(models.Site{
		Name: "Site A", Slug: "site-a", BaseURL: "https://a.com",
		Type: "alm", Config: "{}", Language: "en", Enabled: true,
	})
	site2, _ := d.InsertSite(models.Site{
		Name: "Site B", Slug: "site-b", BaseURL: "https://b.com",
		Type: "alm", Config: "{}", Language: "en", Enabled: true,
	})

	d.InsertPost(models.Post{
		SiteID: site1, Title: "A Jan",
		URL: "https://a.com/j", NormURL: "https://a.com/j", Date: "2026-01-10",
	})
	d.InsertPost(models.Post{
		SiteID: site2, Title: "B Jan",
		URL: "https://b.com/j", NormURL: "https://b.com/j", Date: "2026-01-25",
	})
	d.InsertPost(models.Post{
		SiteID: site1, Title: "A Mar",
		URL: "https://a.com/m", NormURL: "https://a.com/m", Date: "2026-03-01",
	})

	counts, err := d.GetTimelineCounts(models.PostListParams{}, "monthly")
	if err != nil {
		t.Fatalf("GetTimelineCounts: %v", err)
	}
	if len(counts) != 2 {
		t.Fatalf("expected 2 months, got %d", len(counts))
	}
	if counts[0].Month != "2026-01" || counts[0].Count != 2 {
		t.Errorf("expected 2026-01 count=2, got %s count=%d", counts[0].Month, counts[0].Count)
	}
	if counts[1].Month != "2026-03" || counts[1].Count != 1 {
		t.Errorf("expected 2026-03 count=1, got %s count=%d", counts[1].Month, counts[1].Count)
	}
}

func TestGetTimelineCounts_MonthlyWithSearchQuery(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)

	d.InsertPost(models.Post{
		SiteID: siteID, Title: "EU sanctions update",
		URL: "https://test.com/s1", NormURL: "https://test.com/s1", Date: "2026-01-15",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Local weather forecast",
		URL: "https://test.com/w1", NormURL: "https://test.com/w1", Date: "2026-01-20",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "More sanctions news",
		URL: "https://test.com/s2", NormURL: "https://test.com/s2", Date: "2026-02-05",
	})

	counts, err := d.GetTimelineCounts(models.PostListParams{Query: "sanctions"}, "monthly")
	if err != nil {
		t.Fatalf("GetTimelineCounts: %v", err)
	}
	if len(counts) != 2 {
		t.Fatalf("expected 2 months, got %d", len(counts))
	}
	if counts[0].Month != "2026-01" || counts[0].Count != 1 {
		t.Errorf("expected 2026-01 count=1, got %s count=%d", counts[0].Month, counts[0].Count)
	}
	if counts[1].Month != "2026-02" || counts[1].Count != 1 {
		t.Errorf("expected 2026-02 count=1, got %s count=%d", counts[1].Month, counts[1].Count)
	}
}

func TestGetTimelineCounts_MonthlyWithTagFilter(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)

	id1, _ := d.InsertPost(models.Post{
		SiteID: siteID, Title: "Tagged post Jan",
		URL: "https://test.com/t1", NormURL: "https://test.com/t1", Date: "2026-01-15",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Untagged post Jan",
		URL: "https://test.com/u1", NormURL: "https://test.com/u1", Date: "2026-01-20",
	})
	id3, _ := d.InsertPost(models.Post{
		SiteID: siteID, Title: "Tagged post Feb",
		URL: "https://test.com/t2", NormURL: "https://test.com/t2", Date: "2026-02-10",
	})

	tagID, _ := d.CreateTag("politics")
	d.SetPostTags(id1, []int64{tagID})
	d.SetPostTags(id3, []int64{tagID})

	counts, err := d.GetTimelineCounts(models.PostListParams{TagName: "politics"}, "monthly")
	if err != nil {
		t.Fatalf("GetTimelineCounts: %v", err)
	}
	if len(counts) != 2 {
		t.Fatalf("expected 2 months, got %d", len(counts))
	}
	if counts[0].Month != "2026-01" || counts[0].Count != 1 {
		t.Errorf("expected 2026-01 count=1, got %s count=%d", counts[0].Month, counts[0].Count)
	}
	if counts[1].Month != "2026-02" || counts[1].Count != 1 {
		t.Errorf("expected 2026-02 count=1, got %s count=%d", counts[1].Month, counts[1].Count)
	}
}

func TestGetTimelineCounts_DailyGranularity(t *testing.T) {
	d := testDB(t)
	siteID := seedSite(t, d)

	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Day 15 post 1",
		URL: "https://test.com/d1", NormURL: "https://test.com/d1", Date: "2026-01-15",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Day 15 post 2",
		URL: "https://test.com/d2", NormURL: "https://test.com/d2", Date: "2026-01-15",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Day 20 post",
		URL: "https://test.com/d3", NormURL: "https://test.com/d3", Date: "2026-01-20",
	})
	d.InsertPost(models.Post{
		SiteID: siteID, Title: "Feb post",
		URL: "https://test.com/d4", NormURL: "https://test.com/d4", Date: "2026-02-05",
	})

	counts, err := d.GetTimelineCounts(models.PostListParams{}, "daily")
	if err != nil {
		t.Fatalf("GetTimelineCounts: %v", err)
	}
	if len(counts) != 3 {
		t.Fatalf("expected 3 days, got %d", len(counts))
	}
	if counts[0].Month != "2026-01-15" || counts[0].Count != 2 {
		t.Errorf("expected 2026-01-15 count=2, got %s count=%d", counts[0].Month, counts[0].Count)
	}
	if counts[1].Month != "2026-01-20" || counts[1].Count != 1 {
		t.Errorf("expected 2026-01-20 count=1, got %s count=%d", counts[1].Month, counts[1].Count)
	}
	if counts[2].Month != "2026-02-05" || counts[2].Count != 1 {
		t.Errorf("expected 2026-02-05 count=1, got %s count=%d", counts[2].Month, counts[2].Count)
	}
}

func TestGetTimelineCounts_NoResults(t *testing.T) {
	d := testDB(t)

	counts, err := d.GetTimelineCounts(models.PostListParams{}, "monthly")
	if err != nil {
		t.Fatalf("GetTimelineCounts: %v", err)
	}
	if counts == nil {
		t.Error("expected empty slice [], not nil")
	}
	if len(counts) != 0 {
		t.Errorf("expected 0 results, got %d", len(counts))
	}
}

func strPtr(s string) *string {
	return &s
}
