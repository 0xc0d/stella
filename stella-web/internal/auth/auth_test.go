package auth

import (
	"sync"
	"testing"
	"time"
)

func TestCheckPassword(t *testing.T) {
	a := New("mysecret")
	if !a.CheckPassword("mysecret") {
		t.Error("correct password rejected")
	}
	if a.CheckPassword("wrong") {
		t.Error("wrong password accepted")
	}
}

func TestSessionCreateValidate(t *testing.T) {
	a := New("secret")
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
	a := New("secret")
	session := a.CreateSession(false)
	a.DestroySession(session.Token)
	if a.ValidateSession(session.Token) {
		t.Error("destroyed session still valid")
	}
}

func TestSessionExpiry(t *testing.T) {
	a := New("secret")
	session := a.CreateSession(false)

	// Manually backdating is not directly possible without internal access,
	// but we can verify the regular expiry is ~24h (not remember-me 30d).
	if session.ExpiresAt.Before(time.Now().Add(23*time.Hour)) {
		t.Error("short-session expiry should be ~24h from now")
	}
	if session.ExpiresAt.After(time.Now().Add(25*time.Hour)) {
		t.Error("short-session expiry should not exceed 25h")
	}
}

func TestRememberMeLongerExpiry(t *testing.T) {
	a := New("secret")
	short := a.CreateSession(false)
	long := a.CreateSession(true)

	if !long.ExpiresAt.After(short.ExpiresAt) {
		t.Error("remember-me session should expire later than short session")
	}
	// remember-me should be ~30 days
	if long.ExpiresAt.Before(time.Now().Add(29 * 24 * time.Hour)) {
		t.Error("remember-me session should be at least 29 days from now")
	}
}

func TestInvalidSessionToken(t *testing.T) {
	a := New("secret")
	if a.ValidateSession("") {
		t.Error("empty token should be invalid")
	}
	if a.ValidateSession("deadbeef1234567890abcdef") {
		t.Error("random token should be invalid")
	}
}

func TestMultipleConcurrentSessions(t *testing.T) {
	a := New("secret")
	const n = 10
	tokens := make([]string, n)

	// Create sessions concurrently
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

	// All sessions should be unique and valid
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
