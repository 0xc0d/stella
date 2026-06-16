package main

import (
	"encoding/csv"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"log"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"github.com/0xc0d/stella-web/internal/db"
	"github.com/0xc0d/stella-web/internal/models"
)

var csvFileRe = regexp.MustCompile(`^posts_(.+)_(\d{4})\.csv$`)

var knownSites = []models.Site{
	{Name: "Östlicher Wind", Slug: "ostlicherwind_org", BaseURL: "https://ostlicherwind.org", Type: "alm", Config: "{}", Language: "de", Enabled: true},
	{Name: "Stolz Volk", Slug: "stolzvolk_ac", BaseURL: "https://stolzvolk.ac", Type: "alm", Config: "{}", Language: "de", Enabled: true},
	{Name: "RRN", Slug: "rrn_com_tr", BaseURL: "https://rrn.com.tr", Type: "newsflow", Config: "{}", Language: "tr", Enabled: true},
	{Name: "Brennende Frage", Slug: "brennendefrage_net", BaseURL: "https://brennendefrage.net", Type: "alm", Config: "{}", Language: "de", Enabled: true},
	{Name: "Wahlomacht", Slug: "wahlomacht_io", BaseURL: "https://wahlomacht.io", Type: "alm", Config: "{}", Language: "de", Enabled: true},
	{Name: "DM Zeitung", Slug: "dmzeitung_net", BaseURL: "https://dmzeitung.net", Type: "alm", Config: "{}", Language: "de", Enabled: true},
}

func normURL(url string) string {
	u := strings.TrimSpace(url)
	u = strings.TrimRight(u, "/")
	u = strings.ToLower(u)
	re := regexp.MustCompile(`^(https?://[^/]+)/en/`)
	return re.ReplaceAllString(u, "${1}/")
}

func main() {
	sourceDir := flag.String("source", "..", "path to Python stella directory")
	dbPath := flag.String("db", "stella.db", "path to SQLite database")
	flag.Parse()

	database, err := db.Open(*dbPath)
	if err != nil {
		log.Fatalf("open db: %v", err)
	}
	defer database.Close()

	// Step 1: Insert known sites
	siteIDs := make(map[string]int64)
	for _, site := range knownSites {
		id, err := database.InsertSite(site)
		if err != nil {
			log.Printf("WARN: insert site %s: %v (may already exist)", site.Slug, err)
			s, err2 := database.GetSiteBySlug(site.Slug)
			if err2 != nil {
				log.Fatalf("cannot find site %s: %v", site.Slug, err2)
			}
			siteIDs[site.Slug] = s.ID
		} else {
			siteIDs[site.Slug] = id
		}
	}

	// Step 2: Load state
	state := loadState(filepath.Join(*sourceDir, "stella_state.json"))
	bookmarks := loadBookmarks(filepath.Join(*sourceDir, "bookmarks.json"))

	bookmarkURLs := make(map[string]bool)
	for _, b := range bookmarks {
		bookmarkURLs[normURL(b.URL)] = true
	}

	// Step 3: Import CSVs
	csvFiles, _ := filepath.Glob(filepath.Join(*sourceDir, "posts_*.csv"))
	totalPosts := 0
	for _, csvPath := range csvFiles {
		base := filepath.Base(csvPath)
		m := csvFileRe.FindStringSubmatch(base)
		if m == nil {
			continue
		}
		slug := m[1]
		siteID, ok := siteIDs[slug]
		if !ok {
			log.Printf("WARN: unknown site slug %q in %s, skipping", slug, base)
			continue
		}

		count := importCSV(database, csvPath, siteID, state, bookmarkURLs)
		totalPosts += count
		fmt.Printf("  %s: %d posts\n", base, count)
	}

	// Step 4: Import tags from state
	importTags(database, state)

	// Step 5: Import filter history from state
	importFilterHistory(database, state)

	fmt.Printf("\nDone. %d posts imported.\n", totalPosts)
}

type stateEntry struct {
	Read bool     `json:"read"`
	Tags []string `json:"tags"`
}

type bookmark struct {
	Date  string `json:"date"`
	Title string `json:"title"`
	URL   string `json:"url"`
}

type stateFile struct {
	Entries map[string]stateEntry
	Meta    struct {
		FilterHistory []models.FilterSpec `json:"filter_history"`
	}
}

func loadState(path string) stateFile {
	var sf stateFile
	sf.Entries = make(map[string]stateEntry)

	data, err := os.ReadFile(path)
	if err != nil {
		log.Printf("WARN: no state file: %v", err)
		return sf
	}

	var raw map[string]json.RawMessage
	if err := json.Unmarshal(data, &raw); err != nil {
		log.Printf("WARN: parse state: %v", err)
		return sf
	}

	for key, val := range raw {
		if key == "__meta__" {
			json.Unmarshal(val, &sf.Meta)
			continue
		}
		var entry stateEntry
		json.Unmarshal(val, &entry)
		sf.Entries[normURL(key)] = entry
	}
	return sf
}

func loadBookmarks(path string) []bookmark {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil
	}
	var bm []bookmark
	json.Unmarshal(data, &bm)
	return bm
}

func importCSV(database *db.DB, path string, siteID int64, state stateFile, bookmarkURLs map[string]bool) int {
	f, err := os.Open(path)
	if err != nil {
		log.Printf("WARN: open %s: %v", path, err)
		return 0
	}
	defer f.Close()

	r := csv.NewReader(f)
	r.LazyQuotes = true
	r.FieldsPerRecord = -1

	count := 0
	for {
		record, err := r.Read()
		if err == io.EOF {
			break
		}
		if err != nil {
			continue
		}
		if len(record) < 3 {
			continue
		}

		date := strings.TrimSpace(record[0])
		title := strings.TrimSpace(record[1])
		url := strings.TrimSpace(record[2])
		var text *string
		if len(record) >= 4 && strings.TrimSpace(record[3]) != "" {
			t := strings.TrimSpace(record[3])
			text = &t
		}

		norm := normURL(url)
		if norm == "" {
			continue
		}

		entry := state.Entries[norm]
		isBookmarked := bookmarkURLs[norm]

		post := models.Post{
			SiteID:       siteID,
			Title:        title,
			URL:          url,
			NormURL:      norm,
			Date:         date,
			Text:         text,
			IsRead:       entry.Read,
			IsBookmarked: isBookmarked,
		}

		database.InsertPost(post)
		count++
	}
	return count
}

func importTags(database *db.DB, state stateFile) {
	tagPosts := make(map[string][]string)
	for url, entry := range state.Entries {
		for _, tag := range entry.Tags {
			tagPosts[tag] = append(tagPosts[tag], url)
		}
	}

	for tagName, urls := range tagPosts {
		tagID, err := database.GetOrCreateTag(tagName)
		if err != nil {
			continue
		}

		for _, norm := range urls {
			var postID int64
			err := database.RawDB().QueryRow(
				"SELECT id FROM posts WHERE norm_url = ?", norm,
			).Scan(&postID)
			if err != nil {
				continue
			}
			database.RawDB().Exec(
				"INSERT OR IGNORE INTO post_tags (post_id, tag_id) VALUES (?, ?)",
				postID, tagID,
			)
		}
	}
}

func importFilterHistory(database *db.DB, state stateFile) {
	for i, spec := range state.Meta.FilterHistory {
		database.SaveFilter(
			fmt.Sprintf("History %d", i+1),
			spec,
			true,
		)
	}
}
