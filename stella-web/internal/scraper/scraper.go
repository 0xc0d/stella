package scraper

import (
	"fmt"
	"log"
	"net/http"
	"net/url"
	"strings"
	"time"

	"github.com/mmcdole/gofeed"

	"github.com/0xc0d/stella-web/internal/db"
	"github.com/0xc0d/stella-web/internal/models"
)

type Result struct {
	SiteSlug string `json:"site_slug"`
	SiteName string `json:"site_name"`
	NewCount int    `json:"new_count"`
	Error    string `json:"error,omitempty"`
}

var httpClient = &http.Client{Timeout: 30 * time.Second}

func ScrapeSite(database *db.DB, site *models.Site) Result {
	if site.Type == "archive" {
		return ScrapeYakovlevArchive(database, site)
	}

	result := Result{SiteSlug: site.Slug, SiteName: site.Name}

	fp := gofeed.NewParser()
	fp.Client = httpClient
	fp.UserAgent = "Stella/1.0 (news reader)"

	feedURL := feedURLForSite(site)
	feed, err := tryParseFeed(fp, feedURL, site.BaseURL)
	if err != nil {
		result.Error = fmt.Sprintf("fetch failed: %v", err)
		database.UpdateSiteStatus(site.ID, result.Error, time.Now().Format("2006-01-02 15:04:05"))
		return result
	}

	for _, item := range feed.Items {
		if item.Title == "" || item.Link == "" {
			continue
		}

		dateStr := ""
		if item.PublishedParsed != nil {
			dateStr = item.PublishedParsed.Format("2006-01-02 15:04:05")
		} else if item.UpdatedParsed != nil {
			dateStr = item.UpdatedParsed.Format("2006-01-02 15:04:05")
		} else {
			dateStr = time.Now().Format("2006-01-02 15:04:05")
		}

		text := item.Content
		if text == "" {
			text = item.Description
		}

		post := models.Post{
			SiteID:  site.ID,
			Title:   strings.TrimSpace(item.Title),
			URL:     item.Link,
			NormURL: normalizeURL(item.Link),
			Date:    dateStr,
			Text:    strPtr(text),
		}

		id, err := database.InsertPost(post)
		if err != nil {
			continue
		}
		if id > 0 {
			result.NewCount++
		}
	}

	database.UpdateSiteStatus(site.ID, "", time.Now().Format("2006-01-02 15:04:05"))
	log.Printf("scrape %s: %d new posts from %d items", site.Slug, result.NewCount, len(feed.Items))
	return result
}

func feedURLForSite(site *models.Site) string {
	if site.Config != "" && site.Config != "{}" {
		return site.Config
	}
	return site.BaseURL
}

func tryParseFeed(fp *gofeed.Parser, primary string, baseURL string) (*gofeed.Feed, error) {
	feed, err := fp.ParseURL(primary)
	if err == nil {
		return feed, nil
	}

	suffixes := []string{"/feed", "/rss", "/atom.xml", "/feed.xml", "/rss.xml"}
	for _, s := range suffixes {
		candidate := strings.TrimRight(baseURL, "/") + s
		if candidate == primary {
			continue
		}
		feed, err2 := fp.ParseURL(candidate)
		if err2 == nil {
			return feed, nil
		}
	}
	return nil, err
}

func normalizeURL(raw string) string {
	u, err := url.Parse(raw)
	if err != nil {
		return raw
	}
	u.Fragment = ""
	u.RawQuery = ""
	host := strings.TrimPrefix(u.Host, "www.")
	return strings.ToLower(u.Scheme + "://" + host + u.Path)
}

func strPtr(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}
