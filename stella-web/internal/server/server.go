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
)

type Server struct {
	db     *db.DB
	auth   *auth.Auth
	router chi.Router
}

func New(database *db.DB, a *auth.Auth, staticFS *embed.FS) *Server {
	s := &Server{
		db:     database,
		auth:   a,
		router: chi.NewRouter(),
	}

	s.router.Use(chiMiddleware.Logger)
	s.router.Use(chiMiddleware.Recoverer)

	s.router.Post("/api/auth/login", s.handleLogin)
	s.router.Post("/api/auth/logout", s.handleLogout)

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

		r.Get("/api/search", s.handleSearch)

		r.Get("/api/filters", s.handleListFilters)
		r.Post("/api/filters", s.handleSaveFilter)
		r.Delete("/api/filters/{id}", s.handleDeleteFilter)

		r.Get("/api/settings", s.handleGetSettings)
		r.Put("/api/settings", s.handleUpdateSettings)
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
