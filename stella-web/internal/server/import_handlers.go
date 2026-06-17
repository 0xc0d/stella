package server

import (
	"encoding/json"
	"io"
	"net/http"
	"regexp"
	"strings"
)

var reEnPrefix = regexp.MustCompile(`^(https?://[^/]+)/en/`)

func normalizeURL(u string) string {
	u = strings.TrimSpace(u)
	u = strings.TrimRight(u, "/")
	u = strings.ToLower(u)
	return reEnPrefix.ReplaceAllString(u, "${1}/")
}

func contains(ids []int64, id int64) bool {
	for _, v := range ids {
		if v == id {
			return true
		}
	}
	return false
}

func (s *Server) handleImport(w http.ResponseWriter, r *http.Request) {
	// Parse multipart form (max 10 MB)
	if err := r.ParseMultipartForm(10 << 20); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "failed to parse form"})
		return
	}

	file, _, err := r.FormFile("file")
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "no file uploaded"})
		return
	}
	defer file.Close()

	data, err := io.ReadAll(file)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "failed to read file"})
		return
	}

	// Parse the raw JSON to detect the format.
	var raw map[string]json.RawMessage
	if err := json.Unmarshal(data, &raw); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON"})
		return
	}

	// The real stella_state.json uses URL keys → {read, tags:[]} plus an
	// optional __meta__ key.  We collect bookmarks (is_bookmarked implied
	// by a "bookmarked" field or separate bookmarks.json convention) and
	// per-post tags from the entries.
	//
	// For simplicity the web upload supports:
	//   1. Real format: URL keys → {read, tags, bookmarked?}
	//   2. Simplified format: {bookmarks:[url,...], tags:{name:[url,...]}}
	//      (the shape described in the design spec)

	bookmarked := 0
	tagged := 0
	bookmarksTotal := 0
	tagsTotal := 0

	// Detect format: if there's a "bookmarks" or "tags" key that is an
	// array / object of strings (not a URL-shaped key), use simplified format.
	_, hasBookmarksKey := raw["bookmarks"]
	_, hasTagsKey := raw["tags"]

	if hasBookmarksKey || hasTagsKey {
		// --- Simplified format ---
		var state struct {
			Bookmarks []string            `json:"bookmarks"`
			Tags      map[string][]string `json:"tags"`
		}
		if err := json.Unmarshal(data, &state); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid JSON"})
			return
		}

		bookmarksTotal = len(state.Bookmarks)
		for _, u := range state.Bookmarks {
			norm := normalizeURL(u)
			if err := s.db.BookmarkByURL(norm); err == nil {
				bookmarked++
			}
		}

		for tagName, urls := range state.Tags {
			tagsTotal += len(urls)
			tagID, err := s.db.GetOrCreateTag(tagName)
			if err != nil {
				continue
			}
			for _, u := range urls {
				norm := normalizeURL(u)
				postID, err := s.db.GetPostIDByURL(norm)
				if err != nil {
					continue
				}
				existing, err := s.db.GetPostTagIDs(postID)
				if err != nil {
					continue
				}
				if !contains(existing, tagID) {
					if err := s.db.SetPostTags(postID, append(existing, tagID)); err == nil {
						tagged++
					}
				}
			}
		}
	} else {
		// --- Real stella_state.json format ---
		// Each key is a URL; value is {read: bool, tags: [string,...], bookmarked?: bool}
		type stateEntry struct {
			Read       bool     `json:"read"`
			Tags       []string `json:"tags"`
			Bookmarked bool     `json:"bookmarked"`
		}

		// Collect tag→urls from entries for counting
		tagPosts := make(map[string][]string)

		for key, val := range raw {
			if key == "__meta__" {
				continue
			}
			norm := normalizeURL(key)

			var entry stateEntry
			if err := json.Unmarshal(val, &entry); err != nil {
				continue
			}

			if entry.Bookmarked {
				bookmarksTotal++
				if err := s.db.BookmarkByURL(norm); err == nil {
					bookmarked++
				}
			}

			for _, tag := range entry.Tags {
				tagPosts[tag] = append(tagPosts[tag], norm)
				tagsTotal++
			}
		}

		// Apply tags
		for tagName, urls := range tagPosts {
			tagID, err := s.db.GetOrCreateTag(tagName)
			if err != nil {
				continue
			}
			for _, norm := range urls {
				postID, err := s.db.GetPostIDByURL(norm)
				if err != nil {
					continue
				}
				existing, err := s.db.GetPostTagIDs(postID)
				if err != nil {
					continue
				}
				if !contains(existing, tagID) {
					if err := s.db.SetPostTags(postID, append(existing, tagID)); err == nil {
						tagged++
					}
				}
			}
		}
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"status":            "ok",
		"bookmarks_applied": bookmarked,
		"tags_applied":      tagged,
		"bookmarks_total":   bookmarksTotal,
		"tags_total":        tagsTotal,
	})
}
