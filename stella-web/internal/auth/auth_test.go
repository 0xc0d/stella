package auth

import (
	"sync"
	"testing"
	"time"
)

type memStore struct {
	mu       sync.RWMutex
	sessions map[string]time.Time
}

func newMemStore() *memStore {
	return &memStore{sessions: make(map[string]time.Time)}
}

func (m *memStore) SaveSession(token string, expiresAt time.Time) error {
	m.mu.Lock()
	m.sessions[token] = expiresAt
	m.mu.Unlock()
	return nil
}

func (m *memStore) DeleteSession(token string) error {
	m.mu.Lock()
	delete(m.sessions, token)
	m.mu.Unlock()
	return nil
}

func (m *memStore) ValidateSession(token string) (bool, error) {
	m.mu.RLock()
	exp, ok := m.sessions[token]
	m.mu.RUnlock()
	if !ok {
		return false, nil
	}
	if time.Now().After(exp) {
		m.DeleteSession(token)
		return false, nil
	}
	return true, nil
}

func TestCheckPassword(t *testing.T) {
	a := New("mysecret", newMemStore())
	if !a.CheckPassword("mysecret") {
		t.Error("correct password rejected")
	}
	if a.CheckPassword("wrong") {
		t.Error("wrong password accepted")
	}
}

func TestSessionCreateValidate(t *testing.T) {
	a := New("secret", newMemStore())
	session := a.CreateSession(false)
	if session.Token == "" {
		t.Error("empty session token")
	}
	if !a.ValidateSession(session.Token) {
		t.Error("valid session rejected")
	}
	if a.ValidateSession("garbage") {
		t.Error("invalid session accepted")
	}
}

func TestSessionDestroy(t *testing.T) {
	a := New("secret", newMemStore())
	session := a.CreateSession(false)
	a.DestroySession(session.Token)
	if a.ValidateSession(session.Token) {
		t.Error("destroyed session still valid")
	}
}

func TestSessionExpiry(t *testing.T) {
	a := New("secret", newMemStore())
	session := a.CreateSession(false)

	if session.ExpiresAt.Before(time.Now().Add(23 * time.Hour)) {
		t.Error("short-session expiry should be ~24h from now")
	}
	if session.ExpiresAt.After(time.Now().Add(25 * time.Hour)) {
		t.Error("short-session expiry should not exceed 25h")
	}
}

func TestRememberMeLongerExpiry(t *testing.T) {
	a := New("secret", newMemStore())
	short := a.CreateSession(false)
	long := a.CreateSession(true)

	if !long.ExpiresAt.After(short.ExpiresAt) {
		t.Error("remember-me session should expire later than short session")
	}
	if long.ExpiresAt.Before(time.Now().Add(29 * 24 * time.Hour)) {
		t.Error("remember-me session should be at least 29 days from now")
	}
}

func TestInvalidSessionToken(t *testing.T) {
	a := New("secret", newMemStore())
	if a.ValidateSession("") {
		t.Error("empty token should be invalid")
	}
	if a.ValidateSession("deadbeef1234567890abcdef") {
		t.Error("random token should be invalid")
	}
}

func TestMultipleConcurrentSessions(t *testing.T) {
	a := New("secret", newMemStore())
	const n = 10
	tokens := make([]string, n)

	var wg sync.WaitGroup
	var mu sync.Mutex
	for i := 0; i < n; i++ {
		wg.Add(1)
		go func(idx int) {
			defer wg.Done()
			s := a.CreateSession(false)
			mu.Lock()
			tokens[idx] = s.Token
			mu.Unlock()
		}(i)
	}
	wg.Wait()

	seen := make(map[string]bool)
	for _, tok := range tokens {
		if tok == "" {
			t.Error("got empty token from concurrent CreateSession")
		}
		if seen[tok] {
			t.Errorf("duplicate token: %s", tok)
		}
		seen[tok] = true
		if !a.ValidateSession(tok) {
			t.Errorf("session %s should be valid", tok)
		}
	}
}
