package server

import (
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"

	"github.com/0xc0d/stella-web/internal/models"
)

func (s *Server) handleListPosts(w http.ResponseWriter, r *http.Request) {
	params := models.PostListParams{
		SiteSlug:   r.URL.Query().Get("site"),
		Query:      r.URL.Query().Get("q"),
		TagName:    r.URL.Query().Get("tag"),
		DateFrom:   r.URL.Query().Get("date_from"),
		DateTo:     r.URL.Query().Get("date_to"),
		Bookmarked: parseBoolParam(r, "bookmarked"),
		Unread:     parseBoolParam(r, "unread"),
		Language:   r.URL.Query().Get("language"),
		Annotated:  parseBoolParam(r, "annotated"),
		TitleWords: r.URL.Query().Get("title_words"),
		TitleMode:  r.URL.Query().Get("title_mode"),
		TextWords:  r.URL.Query().Get("text_words"),
		TextMode:   r.URL.Query().Get("text_mode"),
		Page:       parseIntParam(r, "page", 1),
		Limit:      parseIntParam(r, "limit", 50),
	}

	result, err := s.db.ListPosts(params)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, result)
}

func (s *Server) handleGetPost(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid id"})
		return
	}

	post, err := s.db.GetPost(id)
	if err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "not found"})
		return
	}
	writeJSON(w, http.StatusOK, post)
}

func (s *Server) handleUpdatePost(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid id"})
		return
	}

	var body struct {
		IsRead       *bool `json:"is_read"`
		IsBookmarked *bool `json:"is_bookmarked"`
	}
	if err := readJSON(r, &body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid body"})
		return
	}

	if body.IsRead != nil {
		if err := s.db.UpdatePostRead(id, *body.IsRead); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
	}
	if body.IsBookmarked != nil {
		if err := s.db.UpdatePostBookmark(id, *body.IsBookmarked); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (s *Server) handleSetPostTags(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid id"})
		return
	}

	var body struct {
		TagIDs []int64 `json:"tag_ids"`
	}
	if err := readJSON(r, &body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid body"})
		return
	}

	if err := s.db.SetPostTags(id, body.TagIDs); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (s *Server) handleMonthlyCounts(w http.ResponseWriter, r *http.Request) {
	params := models.PostListParams{
		SiteSlug:   r.URL.Query().Get("site"),
		Query:      r.URL.Query().Get("q"),
		TagName:    r.URL.Query().Get("tag"),
		DateFrom:   r.URL.Query().Get("date_from"),
		DateTo:     r.URL.Query().Get("date_to"),
		Bookmarked: parseBoolParam(r, "bookmarked"),
		Unread:     parseBoolParam(r, "unread"),
		Language:   r.URL.Query().Get("language"),
		Annotated:  parseBoolParam(r, "annotated"),
		TitleWords: r.URL.Query().Get("title_words"),
		TitleMode:  r.URL.Query().Get("title_mode"),
		TextWords:  r.URL.Query().Get("text_words"),
		TextMode:   r.URL.Query().Get("text_mode"),
	}
	granularity := r.URL.Query().Get("granularity")
	if granularity == "" {
		granularity = "monthly"
	}
	counts, err := s.db.GetTimelineCounts(params, granularity)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, counts)
}

func (s *Server) handleBulkUpdatePosts(w http.ResponseWriter, r *http.Request) {
	var body struct {
		IDs          []int64 `json:"ids"`
		IsRead       *bool   `json:"is_read"`
		IsBookmarked *bool   `json:"is_bookmarked"`
		TagIDs       []int64 `json:"tag_ids"`
	}
	if err := readJSON(r, &body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid body"})
		return
	}

	var failed int
	for _, id := range body.IDs {
		if body.IsRead != nil {
			if err := s.db.UpdatePostRead(id, *body.IsRead); err != nil {
				failed++
				continue
			}
		}
		if body.IsBookmarked != nil {
			if err := s.db.UpdatePostBookmark(id, *body.IsBookmarked); err != nil {
				failed++
				continue
			}
		}
		if body.TagIDs != nil {
			if err := s.db.SetPostTags(id, body.TagIDs); err != nil {
				failed++
				continue
			}
		}
	}
	if failed > 0 {
		writeJSON(w, http.StatusOK, map[string]any{"status": "partial", "failed": failed})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}
