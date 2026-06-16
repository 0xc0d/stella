package auth

import (
	"crypto/rand"
	"encoding/hex"
	"sync"
	"time"

	"github.com/0xc0d/stella-web/internal/models"
)

type Auth struct {
	password string
	sessions map[string]models.Session
	mu       sync.RWMutex
}

func New(password string) *Auth {
	return &Auth{
		password: password,
		sessions: make(map[string]models.Session),
	}
}

func (a *Auth) CheckPassword(password string) bool {
	return password == a.password
}

func (a *Auth) CreateSession(remember bool) models.Session {
	b := make([]byte, 32)
	rand.Read(b)
	token := hex.EncodeToString(b)

	expiry := 24 * time.Hour
	if remember {
		expiry = 30 * 24 * time.Hour
	}

	session := models.Session{
		Token:     token,
		ExpiresAt: time.Now().Add(expiry),
	}

	a.mu.Lock()
	a.sessions[token] = session
	a.mu.Unlock()

	return session
}

func (a *Auth) ValidateSession(token string) bool {
	a.mu.RLock()
	session, ok := a.sessions[token]
	a.mu.RUnlock()

	if !ok {
		return false
	}
	if time.Now().After(session.ExpiresAt) {
		a.DestroySession(token)
		return false
	}
	return true
}

func (a *Auth) DestroySession(token string) {
	a.mu.Lock()
	delete(a.sessions, token)
	a.mu.Unlock()
}
