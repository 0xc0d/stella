package server

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/0xc0d/stella-web/internal/auth"
	"github.com/0xc0d/stella-web/internal/db"
)

func testServer(t *testing.T) (*Server, *db.DB) {
	t.Helper()
	d, err := db.Open(t.TempDir() + "/test.db")
	if err != nil {
		t.Fatalf("open db: %v", err)
	}
	t.Cleanup(func() { d.Close() })

	a := auth.New("testpass", d)
	s := New(d, a, nil, "test")
	return s, d
}

func TestLoginLogout(t *testing.T) {
	s, _ := testServer(t)

	// Wrong password
	body, _ := json.Marshal(map[string]any{"password": "wrong"})
	req := httptest.NewRequest("POST", "/api/auth/login", bytes.NewReader(body))
	w := httptest.NewRecorder()
	s.ServeHTTP(w, req)
	if w.Code != http.StatusUnauthorized {
		t.Errorf("expected 401, got %d", w.Code)
	}

	// Correct password
	body, _ = json.Marshal(map[string]any{"password": "testpass", "remember": true})
	req = httptest.NewRequest("POST", "/api/auth/login", bytes.NewReader(body))
	w = httptest.NewRecorder()
	s.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Errorf("expected 200, got %d", w.Code)
	}

	// Extract session cookie
	cookies := w.Result().Cookies()
	var sessionCookie *http.Cookie
	for _, c := range cookies {
		if c.Name == "stella_session" {
			sessionCookie = c
			break
		}
	}
	if sessionCookie == nil {
		t.Fatal("no session cookie set")
	}

	// Authenticated request
	req = httptest.NewRequest("GET", "/api/sites", nil)
	req.AddCookie(sessionCookie)
	w = httptest.NewRecorder()
	s.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Errorf("authenticated request: expected 200, got %d", w.Code)
	}

	// Unauthenticated request
	req = httptest.NewRequest("GET", "/api/sites", nil)
	w = httptest.NewRecorder()
	s.ServeHTTP(w, req)
	if w.Code != http.StatusUnauthorized {
		t.Errorf("unauthenticated request: expected 401, got %d", w.Code)
	}
}
