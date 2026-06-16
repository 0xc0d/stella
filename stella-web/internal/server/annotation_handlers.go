package server

import (
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"

	"github.com/0xc0d/stella-web/internal/models"
)

func (s *Server) handleListAnnotations(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid id"})
		return
	}

	annotations, err := s.db.ListAnnotationsByPost(id)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, annotations)
}

func (s *Server) handleCreateAnnotation(w http.ResponseWriter, r *http.Request) {
	postID, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid id"})
		return
	}

	var body struct {
		Text        string  `json:"text"`
		Note        *string `json:"note"`
		StartOffset *int    `json:"start_offset"`
		EndOffset   *int    `json:"end_offset"`
		Color       string  `json:"color"`
	}
	if err := readJSON(r, &body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid body"})
		return
	}
	if body.Text == "" && body.StartOffset != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "text required for text highlights"})
		return
	}
	if body.Text == "" && body.Note == nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "note required for article comments"})
		return
	}
	if body.Color == "" {
		body.Color = "yellow"
	}

	a := models.Annotation{
		PostID:      postID,
		Text:        body.Text,
		Note:        body.Note,
		StartOffset: body.StartOffset,
		EndOffset:   body.EndOffset,
		Color:       body.Color,
	}
	id, err := s.db.CreateAnnotation(a)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"id": id})
}

func (s *Server) handleUpdateAnnotation(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid id"})
		return
	}

	var body struct {
		Note  *string `json:"note"`
		Color string  `json:"color"`
	}
	if err := readJSON(r, &body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid body"})
		return
	}
	if body.Color == "" {
		body.Color = "yellow"
	}

	if err := s.db.UpdateAnnotation(id, body.Note, body.Color); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (s *Server) handleDeleteAnnotation(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(chi.URLParam(r, "id"), 10, 64)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid id"})
		return
	}

	if err := s.db.DeleteAnnotation(id); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (s *Server) handleListAnnotatedPosts(w http.ResponseWriter, r *http.Request) {
	summaries, err := s.db.ListAnnotatedPosts()
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, summaries)
}
