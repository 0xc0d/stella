package auth

import (
	"crypto/rand"
	"encoding/hex"
	"time"

	"github.com/0xc0d/stella-web/internal/models"
)

type SessionStore interface {
	SaveSession(token string, expiresAt time.Time) error
	DeleteSession(token string) error
	ValidateSession(token string) (bool, error)
}

type Auth struct {
	password string
	store    SessionStore
}

func New(password string, store SessionStore) *Auth {
	return &Auth{
		password: password,
		store:    store,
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

	expiresAt := time.Now().Add(expiry)
	session := models.Session{
		Token:     token,
		ExpiresAt: expiresAt,
	}

	a.store.SaveSession(token, expiresAt)
	return session
}

func (a *Auth) ValidateSession(token string) bool {
	valid, _ := a.store.ValidateSession(token)
	return valid
}

func (a *Auth) DestroySession(token string) {
	a.store.DeleteSession(token)
}
