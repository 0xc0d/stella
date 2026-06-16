// +build ignore

package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	_ "github.com/mattn/go-sqlite3"
)

func translate(text string, sl, tl string) (string, error) {
	if len(text) == 0 {
		return "", nil
	}

	chunks := chunkText(text, 4000)
	var results []string

	for _, chunk := range chunks {
		params := url.Values{}
		params.Set("client", "gtx")
		params.Set("sl", sl)
		params.Set("tl", tl)
		params.Set("dt", "t")
		params.Set("q", chunk)

		reqURL := "https://translate.googleapis.com/translate_a/single?" + params.Encode()
		resp, err := http.Get(reqURL)
		if err != nil {
			return "", fmt.Errorf("http get: %w", err)
		}
		body, err := io.ReadAll(resp.Body)
		resp.Body.Close()
		if err != nil {
			return "", fmt.Errorf("read body: %w", err)
		}
		if resp.StatusCode != 200 {
			return "", fmt.Errorf("status %d: %s", resp.StatusCode, string(body[:min(200, len(body))]))
		}

		var raw []any
		if err := json.Unmarshal(body, &raw); err != nil {
			return "", fmt.Errorf("json parse: %w", err)
		}

		segments, ok := raw[0].([]any)
		if !ok {
			return "", fmt.Errorf("unexpected response format")
		}

		var translated strings.Builder
		for _, seg := range segments {
			arr, ok := seg.([]any)
			if !ok || len(arr) < 1 {
				continue
			}
			if s, ok := arr[0].(string); ok {
				translated.WriteString(s)
			}
		}
		results = append(results, translated.String())
		time.Sleep(500 * time.Millisecond)
	}

	return strings.Join(results, ""), nil
}

func chunkText(text string, maxLen int) []string {
	if len(text) <= maxLen {
		return []string{text}
	}
	var chunks []string
	for len(text) > 0 {
		end := maxLen
		if end > len(text) {
			end = len(text)
		}
		// Try to break at newline
		if end < len(text) {
			idx := strings.LastIndex(text[:end], "\n")
			if idx > maxLen/2 {
				end = idx + 1
			}
		}
		chunks = append(chunks, text[:end])
		text = text[end:]
	}
	return chunks
}

func main() {
	dbPath := "stella.db"
	if len(os.Args) > 1 {
		dbPath = os.Args[1]
	}

	db, err := sql.Open("sqlite3", dbPath+"?_journal_mode=WAL")
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()

	rows, err := db.Query(`
		SELECT p.id, p.title, p.text
		FROM posts p
		JOIN sites s ON p.site_id = s.id
		WHERE s.slug = 'alexanderyakovlev_org'
		  AND (p.title_translated IS NULL OR p.title_translated = '')
		  AND p.text IS NOT NULL AND p.text != ''
		ORDER BY p.id
	`)
	if err != nil {
		log.Fatal(err)
	}

	type post struct {
		id    int64
		title string
		text  string
	}
	var posts []post
	for rows.Next() {
		var p post
		if err := rows.Scan(&p.id, &p.title, &p.text); err != nil {
			log.Fatal(err)
		}
		posts = append(posts, p)
	}
	rows.Close()

	log.Printf("Found %d untranslated Yakovlev posts", len(posts))

	for i, p := range posts {
		log.Printf("[%d/%d] Translating id=%d: %s", i+1, len(posts), p.id, truncate(p.title, 60))

		titleEn, err := translate(p.title, "ru", "en")
		if err != nil {
			log.Printf("  SKIP title error: %v", err)
			continue
		}

		// Translate first 10000 chars of text (some articles are huge)
		textToTranslate := p.text
		if len(textToTranslate) > 10000 {
			textToTranslate = textToTranslate[:10000]
		}
		textEn, err := translate(textToTranslate, "ru", "en")
		if err != nil {
			log.Printf("  SKIP text error: %v", err)
			continue
		}

		_, err = db.Exec(`UPDATE posts SET title_translated = ?, text_translated = ? WHERE id = ?`,
			titleEn, textEn, p.id)
		if err != nil {
			log.Printf("  SKIP db error: %v", err)
			continue
		}

		// Update FTS
		db.Exec(`INSERT INTO posts_fts(posts_fts, rowid, title, title_translated, text, text_translated)
			VALUES('delete', ?, ?, '', ?, '')`, p.id, p.title, p.text)
		db.Exec(`INSERT INTO posts_fts(rowid, title, title_translated, text, text_translated)
			VALUES(?, ?, ?, ?, ?)`, p.id, p.title, titleEn, p.text, textEn)

		log.Printf("  OK: %s", truncate(titleEn, 60))
		time.Sleep(300 * time.Millisecond)
	}

	log.Println("Done!")
}

func truncate(s string, n int) string {
	if len(s) <= n {
		return s
	}
	return s[:n] + "…"
}

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}
