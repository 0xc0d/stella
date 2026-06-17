package server

import (
	"embed"
	"fmt"
	"io/fs"
	"net/http"

	"github.com/go-chi/chi/v5"
	chiMiddleware "github.com/go-chi/chi/v5/middleware"

	"github.com/0xc0d/stella-web/internal/auth"
	"github.com/0xc0d/stella-web/internal/db"
	"github.com/0xc0d/stella-web/internal/ws"
)

type Server struct {
	db      *db.DB
	auth    *auth.Auth
	hub     *ws.Hub
	router  chi.Router
	version string
}

func New(database *db.DB, a *auth.Auth, staticFS *embed.FS, version string) *Server {
	s := &Server{
		db:      database,
		auth:    a,
		hub:     ws.NewHub(),
		router:  chi.NewRouter(),
		version: version,
	}

	s.router.Use(chiMiddleware.Logger)
	s.router.Use(chiMiddleware.Recoverer)

	s.router.Post("/api/auth/login", s.handleLogin)
	s.router.Post("/api/auth/logout", s.handleLogout)
	s.router.Get("/api/ws", s.hub.HandleWS)
	s.router.Get("/api/version", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"version": s.version})
	})

	s.router.Group(func(r chi.Router) {
		r.Use(s.AuthRequired)

		r.Get("/api/sites", s.handleListSites)

		r.Get("/api/posts", s.handleListPosts)
		r.Get("/api/posts/{id}", s.handleGetPost)
		r.Patch("/api/posts/{id}", s.handleUpdatePost)
		r.Post("/api/posts/{id}/tags", s.handleSetPostTags)
		r.Post("/api/posts/bulk", s.handleBulkUpdatePosts)

		r.Get("/api/tags", s.handleListTags)
		r.Post("/api/tags", s.handleCreateTag)
		r.Delete("/api/tags/{id}", s.handleDeleteTag)

		r.Get("/api/posts/{id}/annotations", s.handleListAnnotations)
		r.Post("/api/posts/{id}/annotations", s.handleCreateAnnotation)
		r.Patch("/api/annotations/{id}", s.handleUpdateAnnotation)
		r.Delete("/api/annotations/{id}", s.handleDeleteAnnotation)
		r.Get("/api/annotations", s.handleListAnnotatedPosts)

		r.Get("/api/stats/monthly", s.handleMonthlyCounts)
		r.Get("/api/search", s.handleSearch)

		r.Get("/api/filters", s.handleListFilters)
		r.Post("/api/filters", s.handleSaveFilter)
		r.Delete("/api/filters/{id}", s.handleDeleteFilter)

		r.Get("/api/settings", s.handleGetSettings)
		r.Put("/api/settings", s.handleUpdateSettings)

		r.Post("/api/import", s.handleImport)

		r.Post("/api/sites/{slug}/scrape", s.handleScrapeSite)
		r.Post("/api/scrape", s.handleScrapeAll)
		r.Post("/api/scrape/doc", s.handleScrapeDoc)
	})

	if staticFS != nil {
		sub, err := fs.Sub(*staticFS, "web/dist")
		if err == nil {
			fileServer := http.FileServer(http.FS(sub))
			s.router.Get("/*", func(w http.ResponseWriter, r *http.Request) {
				f, err := sub.Open(r.URL.Path[1:])
				if err != nil {
					r.URL.Path = "/"
				} else {
					f.Close()
				}
				fileServer.ServeHTTP(w, r)
			})
		}
	}

	return s
}

func (s *Server) Run(port int) error {
	addr := fmt.Sprintf(":%d", port)
	fmt.Printf("Stella Web listening on http://localhost%s\n", addr)
	return http.ListenAndServe(addr, s.router)
}

func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	s.router.ServeHTTP(w, r)
}
