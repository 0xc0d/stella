package db

import "time"

func (d *DB) SaveSession(token string, expiresAt time.Time) error {
	_, err := d.db.Exec(
		`INSERT OR REPLACE INTO sessions (token, expires_at) VALUES (?, ?)`,
		token, expiresAt.Format(time.RFC3339),
	)
	return err
}

func (d *DB) DeleteSession(token string) error {
	_, err := d.db.Exec(`DELETE FROM sessions WHERE token = ?`, token)
	return err
}

func (d *DB) ValidateSession(token string) (bool, error) {
	var expiresStr string
	err := d.read.QueryRow(`SELECT expires_at FROM sessions WHERE token = ?`, token).Scan(&expiresStr)
	if err != nil {
		return false, nil
	}
	expires, err := time.Parse(time.RFC3339, expiresStr)
	if err != nil {
		return false, nil
	}
	if time.Now().After(expires) {
		d.DeleteSession(token)
		return false, nil
	}
	return true, nil
}

func (d *DB) CleanExpiredSessions() {
	d.db.Exec(`DELETE FROM sessions WHERE expires_at < ?`, time.Now().Format(time.RFC3339))
}
