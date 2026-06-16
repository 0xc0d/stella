package scraper

import (
	"fmt"
	"log"
	"regexp"
	"strings"
	"time"

	"github.com/PuerkitoBio/goquery"

	"github.com/0xc0d/stella-web/internal/db"
	"github.com/0xc0d/stella-web/internal/models"
)

var docIDRegex = regexp.MustCompile(`/fond/issues-doc/(\d+)`)

func ScrapeYakovlevArchive(database *db.DB, site *models.Site) Result {
	result := Result{SiteSlug: site.Slug, SiteName: site.Name}
	baseURL := strings.TrimRight(site.BaseURL, "/")

	// Step 1: gather all publication/issue pages
	issueURLs := gatherIssuePages(baseURL)
	log.Printf("yakovlev: found %d issue pages to scan", len(issueURLs))

	// Step 2: from each issue page, collect document URLs
	docURLs := map[string]bool{}
	for _, issueURL := range issueURLs {
		docs := extractDocLinks(issueURL, baseURL)
		for _, d := range docs {
			docURLs[d] = true
		}
		time.Sleep(300 * time.Millisecond)
	}
	log.Printf("yakovlev: found %d unique document URLs", len(docURLs))

	// Step 3: scrape each document
	for docURL := range docURLs {
		title, text := scrapeDocPage(docURL)
		if title == "" {
			continue
		}

		post := models.Post{
			SiteID:   site.ID,
			Title:    title,
			URL:      docURL,
			NormURL:  normalizeURL(docURL),
			Date:     extractYearFromDoc(text),
			Text:     strPtr(text),
			Language: strPtr(site.Language),
		}
		id, err := database.InsertPost(post)
		if err != nil {
			continue
		}
		if id > 0 {
			result.NewCount++
		}
		time.Sleep(300 * time.Millisecond)
	}

	database.UpdateSiteStatus(site.ID, "", time.Now().Format("2006-01-02 15:04:05"))
	log.Printf("yakovlev: %d new documents imported", result.NewCount)
	return result
}

func gatherIssuePages(baseURL string) []string {
	var urls []string

	// Scrape /fond/issues paginated list
	for page := 1; page <= 50; page++ {
		pageURL := fmt.Sprintf("%s/fond/issues/pages/%d", baseURL, page)
		resp, err := httpClient.Get(pageURL)
		if err != nil || resp.StatusCode != 200 {
			break
		}
		doc, err := goquery.NewDocumentFromReader(resp.Body)
		resp.Body.Close()
		if err != nil {
			break
		}
		found := false
		doc.Find("a[href*='/fond/issues/']").Each(func(_ int, s *goquery.Selection) {
			href, _ := s.Attr("href")
			if strings.Contains(href, "/pages/") {
				return
			}
			full := baseURL + href
			urls = append(urls, full)
			found = true
		})
		if !found {
			break
		}
		time.Sleep(300 * time.Millisecond)
	}
	return urls
}

func extractDocLinks(issueURL string, baseURL string) []string {
	resp, err := httpClient.Get(issueURL)
	if err != nil || resp.StatusCode != 200 {
		return nil
	}
	doc, err := goquery.NewDocumentFromReader(resp.Body)
	resp.Body.Close()
	if err != nil {
		return nil
	}

	var links []string
	doc.Find("a").Each(func(_ int, s *goquery.Selection) {
		href, _ := s.Attr("href")
		if docIDRegex.MatchString(href) {
			if strings.HasPrefix(href, "/") {
				href = baseURL + href
			}
			links = append(links, href)
		}
	})
	return links
}

func scrapeDocPage(url string) (string, string) {
	resp, err := httpClient.Get(url)
	if err != nil || resp.StatusCode != 200 {
		return "", ""
	}
	doc, err := goquery.NewDocumentFromReader(resp.Body)
	resp.Body.Close()
	if err != nil {
		return "", ""
	}

	title := strings.TrimSpace(doc.Find("title").Text())
	title = strings.TrimPrefix(title, "Архив Александра Н. Яковлева - ")
	title = strings.TrimSpace(title)

	// Get main content - try several selectors
	var text string
	for _, sel := range []string{".ContentRightDivSp", "#ContentRightDivSp", "td[valign='top']"} {
		content := doc.Find(sel)
		if content.Length() > 0 {
			text = strings.TrimSpace(content.Text())
			if len(text) > 100 {
				break
			}
		}
	}

	if text == "" {
		text = strings.TrimSpace(doc.Find("body").Text())
	}

	// Clean up excessive whitespace
	text = regexp.MustCompile(`[ \t]+`).ReplaceAllString(text, " ")
	text = regexp.MustCompile(`\n{3,}`).ReplaceAllString(text, "\n\n")
	text = strings.TrimSpace(text)

	if title == "" && len(text) > 0 {
		lines := strings.SplitN(text, "\n", 2)
		title = lines[0]
		if len(title) > 120 {
			title = title[:120] + "…"
		}
	}

	return title, text
}

func extractYearFromDoc(text string) string {
	yearRe := regexp.MustCompile(`\b(19\d{2}|20[012]\d)\b`)
	matches := yearRe.FindAllString(text, 5)
	if len(matches) > 0 {
		return matches[0] + "-01-01"
	}
	return "1950-01-01"
}
