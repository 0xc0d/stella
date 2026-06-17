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
		time.Sleep(50 * time.Millisecond)
	}
	log.Printf("yakovlev: found %d unique document URLs", len(docURLs))

	// Step 3: scrape each document
	for docURL := range docURLs {
		title, text, date := scrapeDocPageFull(docURL)
		if title == "" {
			continue
		}

		if date == "" {
			date = extractDateFromDoc(text)
		}

		post := models.Post{
			SiteID:   site.ID,
			Title:    title,
			URL:      docURL,
			NormURL:  normalizeURL(docURL),
			Date:     date,
			Text:     strPtr(text),
			Language: strPtr(site.Language),
		}

		if site.Language == "ru" {
			if titleEn, err := TranslateText(title, "ru", "en"); err == nil && titleEn != "" {
				post.TitleTranslated = strPtr(titleEn)
			}
			if textEn, err := TranslateText(text, "ru", "en"); err == nil && textEn != "" {
				post.TextTranslated = strPtr(textEn)
			}
		}

		id, err := database.InsertPost(post)
		if err != nil {
			continue
		}
		if id > 0 {
			result.NewCount++
		}
		time.Sleep(50 * time.Millisecond)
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
		time.Sleep(50 * time.Millisecond)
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

type yakovlevDoc struct {
	title  string
	docNum string
	date   string
	body   string
}

var remarkIDRegex = regexp.MustCompile(`showRemark\((\d+)\)`)
var whitespaceRunRegex = regexp.MustCompile(`[ \t]+`)

func scrapeDocPageFull(pageURL string) (string, string, string) {
	resp, err := httpClient.Get(pageURL)
	if err != nil || resp.StatusCode != 200 {
		return "", "", ""
	}
	doc, err := goquery.NewDocumentFromReader(resp.Body)
	resp.Body.Close()
	if err != nil {
		return "", "", ""
	}

	result := parseYakovlevDoc(doc, pageURL)
	if result.title == "" {
		return "", "", ""
	}

	title := result.title
	if result.docNum != "" {
		title = "Док. №" + result.docNum + " — " + title
	}

	date := ""
	if result.date != "" {
		date = parseDocDate(result.date)
	}

	return title, result.body, date
}

// ScrapeYakovlevSingleDoc scrapes a single document URL and inserts it.
func ScrapeYakovlevSingleDoc(database *db.DB, site *models.Site, docURL string) (*models.Post, error) {
	if existing, err := database.GetPostByNormURL(normalizeURL(docURL)); err == nil {
		return existing, nil
	}

	title, text, date := scrapeDocPageFull(docURL)
	if title == "" {
		return nil, fmt.Errorf("could not parse document from %s", docURL)
	}
	if date == "" {
		date = extractDateFromDoc(text)
	}

	post := models.Post{
		SiteID:   site.ID,
		Title:    title,
		URL:      docURL,
		NormURL:  normalizeURL(docURL),
		Date:     date,
		Text:     strPtr(text),
		Language: strPtr(site.Language),
	}

	// Translate if Russian
	if site.Language == "ru" {
		if titleEn, err := TranslateText(title, "ru", "en"); err == nil && titleEn != "" {
			post.TitleTranslated = strPtr(titleEn)
		} else if err != nil {
			log.Printf("translate title: %v", err)
		}
		if textEn, err := TranslateText(text, "ru", "en"); err == nil && textEn != "" {
			post.TextTranslated = strPtr(textEn)
		} else if err != nil {
			log.Printf("translate text: %v", err)
		}
	}

	id, err := database.InsertPost(post)
	if err != nil {
		return nil, err
	}
	post.ID = id
	return &post, nil
}

// parseDocDate parses "03.03.1949" from span.Data into "1949-03-03"
func parseDocDate(s string) string {
	s = strings.TrimSpace(s)
	if m := dateFullRe.FindStringSubmatch(s); m != nil {
		day := m[1]
		if len(day) == 1 {
			day = "0" + day
		}
		month := m[2]
		if len(month) == 1 {
			month = "0" + month
		}
		return m[3] + "-" + month + "-" + day
	}
	return ""
}

// scrapeDocPage kept for backward compat — returns title, body only
func scrapeDocPage(pageURL string) (string, string) {
	resp, err := httpClient.Get(pageURL)
	if err != nil || resp.StatusCode != 200 {
		return "", ""
	}
	doc, err := goquery.NewDocumentFromReader(resp.Body)
	resp.Body.Close()
	if err != nil {
		return "", ""
	}

	result := parseYakovlevDoc(doc, pageURL)
	if result.title == "" {
		return "", ""
	}

	title := result.title
	if result.docNum != "" {
		title = "Док. №" + result.docNum + " — " + title
	}

	return title, result.body
}

func parseYakovlevDoc(doc *goquery.Document, pageURL string) yakovlevDoc {
	var result yakovlevDoc

	// Title from <title> tag
	result.title = strings.TrimSpace(doc.Find("title").Text())
	result.title = strings.TrimPrefix(result.title, "Архив Александра Н. Яковлева - ")
	result.title = strings.TrimSpace(result.title)

	// Append remark markers from h4 to title
	doc.Find("h4 sup").Each(func(_ int, s *goquery.Selection) {
		num := strings.TrimSpace(s.Text())
		if num != "" {
			result.title += "[" + num + "]"
		}
	})

	// Document number from span.DocumentNumber
	docNumText := strings.TrimSpace(doc.Find("span.DocumentNumber").Text())
	if m := regexp.MustCompile(`№\s*(\d+)`).FindStringSubmatch(docNumText); m != nil {
		result.docNum = m[1]
	}

	// Date from span.Data
	dateText := strings.TrimSpace(doc.Find("span.Data").Text())
	result.date = dateText

	// Collect remark IDs from the content area, then fetch them
	remarkIDs := collectRemarkIDs(doc.Find(".DocumentContentDiv, h4"))
	baseURL := extractBaseURL(pageURL)

	// Body: extract from div.DocumentContentDiv, preserving paragraph structure
	contentDiv := doc.Find(".DocumentContentDiv")
	if contentDiv.Length() == 0 {
		return result
	}

	var paragraphs []string

	// Process each child node of DocumentContentDiv
	contentDiv.Contents().Each(func(_ int, s *goquery.Selection) {
		nodeName := goquery.NodeName(s)
		switch nodeName {
		case "p":
			text := extractParagraphText(s)
			if text != "" {
				paragraphs = append(paragraphs, text)
			}
		case "#text":
			text := cleanInlineText(s.Text())
			if text != "" {
				paragraphs = append(paragraphs, text)
			}
		}
	})

	result.body = strings.Join(paragraphs, "\n\n")

	// Append remarks as footnotes at the end
	if len(remarkIDs) > 0 {
		footnotes := fetchRemarks(remarkIDs, baseURL)
		if footnotes != "" {
			result.body += "\n\n---\n\n" + footnotes
		}
	}

	return result
}

func extractParagraphText(s *goquery.Selection) string {
	var parts []string
	s.Contents().Each(func(_ int, child *goquery.Selection) {
		switch goquery.NodeName(child) {
		case "#text":
			parts = append(parts, child.Text())
		case "a":
			// Remark links become [N] markers
			sup := child.Find("sup")
			if sup.Length() > 0 {
				parts = append(parts, "["+strings.TrimSpace(sup.Text())+"]")
			} else {
				parts = append(parts, child.Text())
			}
		case "sup":
			parts = append(parts, "["+strings.TrimSpace(child.Text())+"]")
		case "em", "i":
			parts = append(parts, child.Text())
		case "b", "strong":
			parts = append(parts, child.Text())
		default:
			parts = append(parts, child.Text())
		}
	})
	return cleanInlineText(strings.Join(parts, ""))
}

func cleanInlineText(s string) string {
	s = strings.ReplaceAll(s, "\n", " ")
	s = strings.ReplaceAll(s, "\r", " ")
	s = strings.ReplaceAll(s, "\t", " ")
	s = whitespaceRunRegex.ReplaceAllString(s, " ")
	s = strings.TrimSpace(s)
	return s
}

func collectRemarkIDs(sel *goquery.Selection) []string {
	seen := map[string]bool{}
	var ids []string
	sel.Find("a[href]").Each(func(_ int, a *goquery.Selection) {
		href, _ := a.Attr("href")
		if m := remarkIDRegex.FindStringSubmatch(href); m != nil {
			id := m[1]
			if !seen[id] {
				seen[id] = true
				ids = append(ids, id)
			}
		}
	})
	return ids
}

func fetchRemarks(ids []string, baseURL string) string {
	var lines []string
	for _, id := range ids {
		remarkURL := baseURL + "/fond/issues-doc/remark/" + id
		resp, err := httpClient.Get(remarkURL)
		if err != nil || resp.StatusCode != 200 {
			continue
		}
		rdoc, err := goquery.NewDocumentFromReader(resp.Body)
		resp.Body.Close()
		if err != nil {
			continue
		}
		remarkText := strings.TrimSpace(rdoc.Find("span.Remark").Text())
		if remarkText != "" {
			remarkText = cleanInlineText(remarkText)
			lines = append(lines, remarkText)
		}
		time.Sleep(200 * time.Millisecond)
	}
	return strings.Join(lines, "\n\n")
}

func extractBaseURL(pageURL string) string {
	// "https://www.alexanderyakovlev.org/fond/issues-doc/71620" → "https://www.alexanderyakovlev.org"
	parts := strings.SplitN(pageURL, "/", 4)
	if len(parts) >= 3 {
		return parts[0] + "//" + parts[2]
	}
	return ""
}

var (
	// DD.MM.YYYY or DD/MM/YYYY (Russian date format)
	dateFullRe = regexp.MustCompile(`\b(\d{1,2})[./](\d{1,2})[./]((?:19|20)\d{2})\b`)
	// "DD month YYYY" in Russian — е.g. "11 июня 1949 г."
	dateRusRe = regexp.MustCompile(`\b(\d{1,2})\s+(январ[яь]|феврал[яь]|март[а]?|апрел[яь]|ма[яй]|июн[яь]|июл[яь]|август[а]?|сентябр[яь]|октябр[яь]|ноябр[яь]|декабр[яь])\s+((?:19|20)\d{2})\b`)
	yearOnlyRe = regexp.MustCompile(`\b(19\d{2}|20[012]\d)\b`)
)

var rusMonths = map[string]string{
	"январ": "01", "феврал": "02", "март": "03", "апрел": "04",
	"ма": "05", "июн": "06", "июл": "07", "август": "08",
	"сентябр": "09", "октябр": "10", "ноябр": "11", "декабр": "12",
}

func extractDateFromDoc(text string) string {
	// Try DD.MM.YYYY or DD/MM/YYYY first
	if m := dateFullRe.FindStringSubmatch(text); m != nil {
		day := fmt.Sprintf("%02s", m[1])
		month := fmt.Sprintf("%02s", m[2])
		if len(day) == 1 {
			day = "0" + day
		}
		if len(month) == 1 {
			month = "0" + month
		}
		return m[3] + "-" + month + "-" + day
	}

	// Try Russian spelled-out dates
	if m := dateRusRe.FindStringSubmatch(text); m != nil {
		day := m[1]
		if len(day) == 1 {
			day = "0" + day
		}
		monthStr := strings.ToLower(m[2])
		mo := "01"
		for prefix, num := range rusMonths {
			if strings.HasPrefix(monthStr, prefix) {
				mo = num
				break
			}
		}
		return m[3] + "-" + mo + "-" + day
	}

	// Fallback: year only
	matches := yearOnlyRe.FindAllString(text, 5)
	if len(matches) > 0 {
		return matches[0] + "-01-01"
	}
	return "1950-01-01"
}
