package main

import (
	"flag"
	"log"
	"os"

	stellaweb "github.com/0xc0d/stella-web"
	"github.com/0xc0d/stella-web/internal/auth"
	"github.com/0xc0d/stella-web/internal/db"
	"github.com/0xc0d/stella-web/internal/server"
)

func main() {
	dbPath := flag.String("db", "stella.db", "path to SQLite database")
	port := flag.Int("port", 8080, "HTTP server port")
	flag.Parse()

	password := os.Getenv("STELLA_PASSWORD")
	if password == "" {
		log.Fatal("STELLA_PASSWORD environment variable is required")
	}

	database, err := db.Open(*dbPath)
	if err != nil {
		log.Fatalf("Failed to open database: %v", err)
	}
	defer database.Close()

	database.CleanExpiredSessions()
	a := auth.New(password, database)
	srv := server.New(database, a, &stellaweb.StaticFS, stellaweb.Version)
	log.Fatal(srv.Run(*port))
}
