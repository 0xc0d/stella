package server

import (
	"net/http"

	"github.com/go-chi/chi/v5"

	"github.com/0xc0d/stella-web/internal/scraper"
	"github.com/0xc0d/stella-web/internal/ws"
)

func (s *Server) handleScrapeSite(w http.ResponseWriter, r *http.Request) {
	slug := chi.URLParam(r, "slug")
	site, err := s.db.GetSiteBySlug(slug)
	if err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "site not found"})
		return
	}

	go func() {
		result := scraper.ScrapeSite(s.db, site)
		if s.hub != nil {
			s.hub.Broadcast(ws.Event{
				Type: "scrape_complete",
				Data: result,
			})
			if result.NewCount > 0 {
				s.hub.Broadcast(ws.Event{
					Type: "new_posts",
					Data: map[string]any{
						"site_slug": result.SiteSlug,
						"count":     result.NewCount,
					},
				})
			}
		}
	}()

	writeJSON(w, http.StatusAccepted, map[string]string{"status": "scraping"})
}

func (s *Server) handleScrapeAll(w http.ResponseWriter, r *http.Request) {
	sites, err := s.db.ListSites()
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	go func() {
		totalNew := 0
		for i := range sites {
			result := scraper.ScrapeSite(s.db, &sites[i])
			totalNew += result.NewCount
			if s.hub != nil {
				s.hub.Broadcast(ws.Event{
					Type: "scrape_complete",
					Data: result,
				})
			}
		}
		if s.hub != nil && totalNew > 0 {
			s.hub.Broadcast(ws.Event{
				Type: "new_posts",
				Data: map[string]any{"count": totalNew},
			})
		}
	}()

	writeJSON(w, http.StatusAccepted, map[string]string{"status": "scraping_all"})
}
