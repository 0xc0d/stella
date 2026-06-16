package auth

import "testing"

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
